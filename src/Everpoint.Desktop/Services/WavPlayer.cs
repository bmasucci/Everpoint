using System.Diagnostics;

namespace Everpoint.App.Services;

/// <summary>
/// Plays a WAV through Windows Media.SoundPlayer via PowerShell — no native audio libraries needed.
/// Each instance plays one sound at a time.
/// </summary>
public sealed class WavPlayer(string name) : IDisposable
{
    private readonly string _file = Path.Combine(Path.GetTempPath(), $"everpoint-{Environment.ProcessId}-{name}.wav");
    private Process? _current;

    /// <summary>Raised when a sound finishes on its own (not when it is stopped).</summary>
    public event EventHandler? Finished;

    public void Play(byte[] wav)
    {
        if (AudioEngine.IsMuted) return;
        Stop();
        File.WriteAllBytes(_file, wav);
        var process = Process.Start(CreateStartInfo(_file))
                      ?? throw new InvalidOperationException("Audio player process did not start");
        process.EnableRaisingEvents = true;
        process.Exited += (_, _) =>
        {
            if (ReferenceEquals(process, _current)) Finished?.Invoke(this, EventArgs.Empty);
        };
        _current = process;
    }

    public void Stop()
    {
        var process = _current;
        _current = null; // set first, so Exited doesn't report "finished"
        try
        {
            if (process is { HasExited: false }) process.Kill();
        }
        catch (InvalidOperationException)
        {
            // already exited
        }
        process?.Dispose();
    }

    public void Dispose()
    {
        Stop();
        try { File.Delete(_file); } catch (IOException) { }
    }

    private static ProcessStartInfo CreateStartInfo(string file)
    {
        var info = new ProcessStartInfo("powershell",
            ["-NoProfile", "-Command", $"(New-Object Media.SoundPlayer '{file}').PlaySync()"])
        {
            UseShellExecute = false,
            CreateNoWindow = true,
        };
        return info;
    }
}
