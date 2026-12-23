using Android.Media;
using Android.OS;
using Everpoint.Core.Services;

namespace Everpoint.Android.Services;

/// <summary>
/// Low-latency real-time audio mixer backed by Android's native <see cref="AudioTrack"/>.
/// Mixes one-shot notes/chords, a looping metronome channel, and a streamed phrase channel on a dedicated thread.
/// </summary>
public sealed class AndroidAudioEngine : IDisposable
{
    public static int SampleRate => WaveRenderer.SampleRate;
    private const int ChunkFrames = 512;

    private readonly AudioTrack _track;
    private readonly Thread _thread;
    private readonly object _lock = new();
    private volatile bool _running = true;
    private volatile bool _paused;
    private float _volume = 1f;

    private readonly List<OneShot> _oneShots = [];
    private LoopChannel? _metronome;
    private PhraseChannel? _phrase;

    private sealed class OneShot(short[] samples)
    {
        public readonly short[] Samples = samples;
        public int Position;
    }

    private sealed class LoopChannel(short[] samples)
    {
        public readonly short[] Samples = samples;
        public int Position;
    }

    private sealed class PhraseChannel
    {
        public WaveStream Stream = null!;
        public object? Tag;
        public bool Playing;
        public bool Paused;
        public float[] MixBuffer = new float[ChunkFrames];
    }

    public AndroidAudioEngine()
    {
        var minBytes = AudioTrack.GetMinBufferSize(SampleRate, ChannelOut.Mono, Encoding.Pcm16bit);
        var bufferBytes = Math.Max(minBytes, ChunkFrames * sizeof(short) * 4);

        var attrs = new AudioAttributes.Builder()!
            .SetUsage(AudioUsageKind.Media)!
            .SetContentType(AudioContentType.Music)!
            .Build()!;

        var format = new AudioFormat.Builder()!
            .SetSampleRate(SampleRate)!
            .SetChannelMask(ChannelOut.Mono)!
            .SetEncoding(Encoding.Pcm16bit)!
            .Build()!;

        var builder = new AudioTrack.Builder()!
            .SetAudioAttributes(attrs)!
            .SetAudioFormat(format)!
            .SetBufferSizeInBytes(bufferBytes)!
            .SetTransferMode(AudioTrackMode.Stream)!;

        if (Build.VERSION.SdkInt >= BuildVersionCodes.O)
            builder.SetPerformanceMode(AudioTrackPerformanceMode.LowLatency);

        _track = builder.Build()!;
        _track.Play();

        _thread = new Thread(MixLoop)
        {
            IsBackground = true,
            Name = "EverpointAudio",
            Priority = System.Threading.ThreadPriority.Highest,
        };
        _thread.Start();
    }

    public static AndroidAudioEngine? TryCreate()
    {
        try
        {
            return new AndroidAudioEngine();
        }
        catch (Exception ex)
        {
            Logger.Error("Android AudioTrack could not be initialized", ex);
            return null;
        }
    }

    public float Volume
    {
        get => Volatile.Read(ref _volume);
        set => Volatile.Write(ref _volume, Math.Clamp(value, 0f, 1f));
    }

    public void PlayOneShot(short[] samples)
    {
        if (samples.Length == 0) return;
        lock (_lock) _oneShots.Add(new OneShot(samples));
    }

    public void StopOneShots()
    {
        lock (_lock) _oneShots.Clear();
    }

    public void StartLoop(short[] samples)
    {
        if (samples.Length == 0) return;
        lock (_lock) _metronome = new LoopChannel(samples);
    }

    public void StopLoop()
    {
        lock (_lock) _metronome = null;
    }

    public void StartPhrase(WaveStream stream, object? tag, bool paused)
    {
        lock (_lock)
        {
            _phrase = new PhraseChannel
            {
                Stream = stream,
                Tag = tag,
                Playing = !paused,
                Paused = paused,
            };
        }
    }

    public bool ReplacePhrase(Func<WaveStream, object?, (WaveStream Stream, object? Tag)?> replace)
    {
        lock (_lock)
        {
            if (_phrase is null) return false;
            var next = replace(_phrase.Stream, _phrase.Tag);
            if (next is null) return false;
            _phrase.Stream = next.Value.Stream;
            _phrase.Tag = next.Value.Tag;
            return true;
        }
    }

    public void PausePhrase()
    {
        lock (_lock)
        {
            if (_phrase is null) return;
            _phrase.Playing = false;
            _phrase.Paused = true;
        }
    }

    public void ResumePhrase()
    {
        lock (_lock)
        {
            if (_phrase is null) return;
            _phrase.Playing = true;
            _phrase.Paused = false;
        }
    }

    public void StopPhrase()
    {
        lock (_lock) _phrase = null;
    }

    public void SetPhraseLooping(bool loop)
    {
        lock (_lock)
        {
            if (_phrase is not null) _phrase.Stream.Loop = loop;
        }
    }

    public bool IsPhrasePlaying
    {
        get { lock (_lock) return _phrase is { Playing: true }; }
    }

    public bool IsPhrasePaused
    {
        get { lock (_lock) return _phrase is { Paused: true }; }
    }

    public (object? Tag, long Sample) PhrasePosition
    {
        get
        {
            lock (_lock)
                return _phrase is null ? (null, 0) : (_phrase.Tag, _phrase.Stream.Position);
        }
    }

    public void Suspend()
    {
        _paused = true;
        try { _track.Pause(); } catch (Exception) { }
    }

    public void Resume()
    {
        _paused = false;
        try { _track.Play(); } catch (Exception) { }
    }

    private void MixLoop()
    {
        var mix = new float[ChunkFrames];
        var pcm = new short[ChunkFrames];

        while (_running)
        {
            if (_paused)
            {
                Thread.Sleep(25);
                continue;
            }

            Array.Clear(mix);
            var vol = Volume;

            lock (_lock)
            {
                // 1. One-shot notes / chords / count-in clicks
                for (var i = _oneShots.Count - 1; i >= 0; i--)
                {
                    var shot = _oneShots[i];
                    var count = Math.Min(ChunkFrames, shot.Samples.Length - shot.Position);
                    for (var s = 0; s < count; s++)
                        mix[s] += shot.Samples[shot.Position + s] / 32768f;
                    shot.Position += count;
                    if (shot.Position >= shot.Samples.Length)
                        _oneShots.RemoveAt(i);
                }

                // 2. Looping metronome
                if (_metronome is { Samples.Length: > 0 } metro)
                {
                    for (var s = 0; s < ChunkFrames; s++)
                    {
                        mix[s] += metro.Samples[metro.Position] / 32768f;
                        if (++metro.Position >= metro.Samples.Length) metro.Position = 0;
                    }
                }

                // 3. Streamed phrase playback
                if (_phrase is { Playing: true } phrase)
                {
                    var read = phrase.Stream.Read(phrase.MixBuffer.AsSpan(0, ChunkFrames));
                    for (var s = 0; s < read; s++)
                        mix[s] += phrase.MixBuffer[s];

                    if (phrase.Stream.IsFinished)
                    {
                        phrase.Playing = false;
                        phrase.Paused = false;
                    }
                }
            }

            for (var s = 0; s < ChunkFrames; s++)
            {
                var limited = WaveStream.Limit(mix[s] * vol);
                pcm[s] = (short)Math.Clamp(limited * short.MaxValue, short.MinValue, short.MaxValue);
            }

            _track.Write(pcm, 0, ChunkFrames);
        }
    }

    public void Dispose()
    {
        _running = false;
        try { _thread.Join(500); } catch (Exception) { }
        try
        {
            _track.Stop();
            _track.Release();
            _track.Dispose();
        }
        catch (Exception) { }
    }
}
