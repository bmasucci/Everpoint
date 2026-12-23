using Android.App;
using Android.Content.PM;
using Avalonia;
using Avalonia.Android;
using Avalonia.Controls.ApplicationLifetimes;
using Everpoint.Android.Services;
using Everpoint.App;
using Everpoint.App.Services;
using Everpoint.App.ViewModels;
using Everpoint.App.Views;
using Everpoint.Core.Services;
using Microsoft.Extensions.DependencyInjection;

namespace Everpoint.Android;

[Activity(
    Label = "Everpoint",
    Theme = "@style/MyTheme.NoActionBar",
    Icon = "@drawable/icon",
    MainLauncher = true,
    ConfigurationChanges = ConfigChanges.Orientation | ConfigChanges.ScreenSize | ConfigChanges.UiMode | ConfigChanges.KeyboardHidden)]
public class MainActivity : AvaloniaMainActivity<App>
{
    private ServiceProvider? _services;
    private AndroidAudioEngine? _audio;

    protected override AppBuilder CustomizeAppBuilder(AppBuilder builder)
    {
        AppSettings.Load().ApplyLanguage();
        App.Start = OpenView;
        return base.CustomizeAppBuilder(builder)
            .WithInterFont()
            .LogToTrace();
    }

    private void OpenView(App app)
    {
        if (app.ApplicationLifetime is not ISingleViewApplicationLifetime single) return;

        var view = new MainView();
        _services = AndroidComposition.Build(this, view.Overlays);
        _audio = _services.GetRequiredService<AndroidAudioDevice>().Engine;

        var vm = _services.GetRequiredService<MainViewModel>();
        var dialogs = _services.GetRequiredService<IDialogService>();
        view.Attach(vm, dialogs);
        single.MainView = view;
    }

    protected override void OnPause()
    {
        _audio?.Suspend();
        base.OnPause();
    }

    protected override void OnResume()
    {
        base.OnResume();
        _audio?.Resume();
    }

    protected override void OnDestroy()
    {
        _services?.Dispose();
        _services = null;
        _audio = null;
        Logger.Info("Android activity destroyed");
        base.OnDestroy();
    }
}
