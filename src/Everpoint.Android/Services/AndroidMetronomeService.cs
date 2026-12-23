using Everpoint.App.Services;
using Everpoint.Core.Services;

namespace Everpoint.Android.Services;

/// <summary>Android metronome: loops one bar of clicks inside <see cref="AndroidAudioEngine"/>.</summary>
public sealed class AndroidMetronomeService(AndroidAudioEngine? engine) : IMetronome, IDisposable
{
    public bool IsRunning { get; private set; }

    public void Start(int bpm, int beatsPerBar = 4)
    {
        IsRunning = true;
        if (engine is not null) engine.StartLoop(ClickTrackRenderer.RenderLoop(bpm, beatsPerBar));
        Logger.Info($"Metronome {bpm} BPM, {(beatsPerBar == 0 ? "no accents" : $"{beatsPerBar}/4")}");
    }

    public void Stop()
    {
        IsRunning = false;
        engine?.StopLoop();
    }

    public void Dispose() => Stop();
}
