using Android.App;
using Everpoint.App.Services;
using Everpoint.App.ViewModels;
using Everpoint.Core.Contracts;
using Everpoint.Core.Storage;
using Microsoft.Extensions.DependencyInjection;

namespace Everpoint.Android.Services;

/// <summary>Shared Android audio device wrapper for DI lifetime management.</summary>
public sealed class AndroidAudioDevice(AndroidAudioEngine? engine) : IDisposable
{
    public AndroidAudioEngine? Engine { get; } = engine;
    public void Dispose() => Engine?.Dispose();
}

/// <summary>DI container for the Android app.</summary>
public static class AndroidComposition
{
    public static ServiceProvider Build(Activity activity, IDialogHost dialogHost)
    {
        var services = new ServiceCollection();

        services.AddSingleton(_ => new AndroidAudioDevice(AndroidAudioEngine.TryCreate()));
        services.AddSingleton<ISoundService>(sp => new AndroidSoundService(sp.GetRequiredService<AndroidAudioDevice>().Engine));
        services.AddSingleton<IMetronome>(sp => new AndroidMetronomeService(sp.GetRequiredService<AndroidAudioDevice>().Engine));
        services.AddSingleton(_ => new PreferencesStore());
        services.AddSingleton<IElementRepository>(_ => new JsonElementRepository(JsonElementRepository.DefaultPath));
        services.AddSingleton<IDialogService>(sp => new DialogService(
            dialogHost,
            sp.GetRequiredService<IElementRepository>(),
            download: (name, bytes) => AndroidFiles.SaveToDownloadsAsync(activity, name, bytes),
            pick: ext => AndroidFiles.PickFileAsync(dialogHost, ext)));
        services.AddSingleton<MainViewModel>();

        return services.BuildServiceProvider(new ServiceProviderOptions { ValidateOnBuild = true, ValidateScopes = true });
    }
}
