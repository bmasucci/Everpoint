using Everpoint.App.Services;
using Everpoint.Core.Contracts;
using Everpoint.Core.Model;
using Everpoint.Core.Services;
using Everpoint.Core.Sound;

namespace Everpoint.Android.Services;

/// <summary>Android implementation of <see cref="ISoundService"/> backed by <see cref="AndroidAudioEngine"/>.</summary>
public sealed class AndroidSoundService(AndroidAudioEngine? engine) : ISoundService, IDisposable
{
    private Phrase? _phrase;
    private PhraseRecording? _recording;
    private BackingPart? _backing;
    private bool _loop;
    private int _change;

    private sealed record PhraseTag(Phrase Phrase, int Length);

    public bool IsLowLatency => engine is not null;

    public Instrument Instrument { get; set; } = new SteelAcoustic();

    public void Play(IPlayable element)
    {
        if (engine is null) return;
        var renderer = new WaveRenderer(Environment.TickCount, Instrument);
        element.Play(renderer);
        engine.PlayOneShot(renderer.ToSamples());
    }

    public async Task PlayPhraseAsync(Phrase phrase, bool loop, double startWhole = 0, bool paused = false, bool? clicks = null)
    {
        if (engine is null) return;
        var instrument = Instrument;
        Interlocked.Increment(ref _change);
        var backing = _backing;
        var recording = await Task.Run(() =>
        {
            var r = PhraseRecording.Make(phrase, instrument, clicks, backing);
            var stream = r.Stream(loop, startWhole);
            engine.StartPhrase(stream, new PhraseTag(phrase, stream.Length), paused);
            return r;
        });
        (_phrase, _recording, _loop) = (phrase, recording, loop);
    }

    public async Task ChangePhraseAsync(Phrase phrase, bool loop, bool paused, bool? clicks)
    {
        if (engine is null || !(engine.IsPhrasePlaying || engine.IsPhrasePaused))
        {
            await PlayPhraseAsync(phrase, loop, (PhrasePositionWhole ?? 0) % Math.Max(phrase.Length, 1e-6), paused, clicks);
            return;
        }
        var change = Interlocked.Increment(ref _change);
        var instrument = Instrument;
        var backing = _backing;
        var recording = await Task.Run(() =>
        {
            var r = PhraseRecording.Make(phrase, instrument, clicks, backing);
            var replaced = engine.ReplacePhrase((old, tag) =>
            {
                if (change != Volatile.Read(ref _change) || tag is not PhraseTag was) return null;
                var whole = was.Phrase.WholeAt(Wrap(old.Position, was.Length, old.Loop) / (double)WaveRenderer.SampleRate);
                if (whole >= was.Phrase.Length && !loop) return null;
                var stream = r.Stream(loop, whole % Math.Max(phrase.Length, 1e-6));
                return (stream, new PhraseTag(phrase, stream.Length));
            });
            return replaced ? r : null;
        });
        if (recording is not null) (_phrase, _recording, _loop) = (phrase, recording, loop);
    }

    public Task<byte[]> RenderWavAsync(MusicElement element, BackingPart? backing = null)
    {
        var instrument = Instrument;
        return Task.Run(() =>
        {
            if (element is not Phrase phrase)
            {
                var renderer = new WaveRenderer(Environment.TickCount, instrument);
                element.Play(renderer);
                return renderer.ToWav();
            }
            var stream = PhraseRecording.Make(phrase, instrument, null, backing).Stream(loop: false);
            var samples = new List<short>(stream.Length + WaveRenderer.SampleRate);
            var piece = new float[8192];
            int read;
            while ((read = stream.Read(piece)) > 0)
                for (var i = 0; i < read; i++)
                    samples.Add((short)Math.Clamp(piece[i] * short.MaxValue, short.MinValue, short.MaxValue));
            return Wav.Encode([.. samples]);
        });
    }

    public void SetBacking(BackingPart? backing) => _backing = backing;

    public void SeekPhrase(double whole)
    {
        if (engine is null || _phrase is null || _recording is null || !(engine.IsPhrasePlaying || engine.IsPhrasePaused)) return;
        Interlocked.Increment(ref _change);
        var stream = _recording.Stream(_loop, whole);
        engine.StartPhrase(stream, new PhraseTag(_phrase, stream.Length), engine.IsPhrasePaused);
    }

    private static long Wrap(long sample, int length, bool loop) =>
        length <= 0 || sample < length ? sample : loop ? sample % length : length;

    public void SetVolume(double volume)
    {
        if (engine is not null) engine.Volume = (float)volume;
    }

    public void PausePhrase() => engine?.PausePhrase();

    public void ResumePhrase() => engine?.ResumePhrase();

    public void StopPhrase()
    {
        Interlocked.Increment(ref _change);
        engine?.StopPhrase();
        engine?.StopOneShots();
    }

    public async Task PlayCountInAsync(double bpm, int beats)
    {
        if (engine is null) return;
        var clicks = ClickTrackRenderer.RenderCountIn(bpm, beats);
        var length = TimeSpan.FromSeconds(clicks.Length / (double)WaveRenderer.SampleRate);
        var clock = System.Diagnostics.Stopwatch.StartNew();
        engine.PlayOneShot(clicks);
        var sleep = length - TimeSpan.FromMilliseconds(25);
        if (sleep > TimeSpan.Zero) await Task.Delay(sleep);
        while (clock.Elapsed < length) Thread.SpinWait(200);
    }

    public bool IsPhrasePlaying => engine?.IsPhrasePlaying ?? false;
    public bool IsPhrasePaused => engine?.IsPhrasePaused ?? false;

    public double? PhrasePositionWhole
    {
        get
        {
            if (engine is null) return null;
            var (tag, sample) = engine.PhrasePosition;
            if (tag is not PhraseTag t) return null;
            return t.Phrase.WholeAt(Wrap(sample, t.Length, _loop) / (double)WaveRenderer.SampleRate);
        }
    }

    public void Dispose() => StopPhrase();
}
