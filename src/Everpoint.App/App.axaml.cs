using Avalonia;
using Avalonia.Markup.Xaml;
using Avalonia.Threading;
using Everpoint.Core.Services;

namespace Everpoint.App;

public partial class App : Application
{
    /// <summary>
    /// What the desktop host does once Avalonia is ready: opens its window (and the tray icon).
    /// Set by Program before the app starts.
    /// </summary>
    public static Action<App>? Start { get; set; }

    public override void Initialize() => AvaloniaXamlLoader.Load(this);

    public override void OnFrameworkInitializationCompleted()
    {
        // Last line of defence: log anything unexpected on the UI thread and keep the app running.
        Dispatcher.UIThread.UnhandledException += (_, args) =>
        {
            Logger.Error("Unhandled UI error", args.Exception);
            args.Handled = true;
        };

        Start?.Invoke(this);

        Logger.Info("Application started");
        base.OnFrameworkInitializationCompleted();
    }
}
