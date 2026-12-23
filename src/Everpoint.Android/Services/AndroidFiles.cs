using Android.App;
using Android.Content;
using Android.OS;
using Android.Provider;
using Android.Widget;
using Avalonia.Platform.Storage;
using Everpoint.App.Services;
using Everpoint.Core.Services;

namespace Everpoint.Android.Services;

/// <summary>
/// Android scoped-storage helpers for importing and exporting files without needing raw filesystem paths.
/// </summary>
public static class AndroidFiles
{
    /// <summary>Saves an exported file into the device's Downloads folder via MediaStore (API 29+) or app Downloads.</summary>
    public static Task SaveToDownloadsAsync(Activity activity, string fileName, byte[] contents) => Task.Run(() =>
    {
        try
        {
            if (Build.VERSION.SdkInt >= BuildVersionCodes.Q && activity.ContentResolver is { } resolver)
            {
                var values = new ContentValues();
                values.Put(MediaStore.IMediaColumns.DisplayName, fileName);
                values.Put(MediaStore.IMediaColumns.MimeType, GetMimeType(fileName));
                values.Put(MediaStore.IMediaColumns.RelativePath, global::Android.OS.Environment.DirectoryDownloads + "/Everpoint");

                var uri = resolver.Insert(MediaStore.Downloads.ExternalContentUri!, values);
                if (uri is not null)
                {
                    using var stream = resolver.OpenOutputStream(uri);
                    if (stream is not null)
                    {
                        stream.Write(contents, 0, contents.Length);
                        stream.Flush();
                    }
                    Logger.Info($"Exported to Downloads/Everpoint/{fileName}");
                    ShowToast(activity, $"Saved to Downloads/Everpoint/{fileName}");
                    return;
                }
            }

            // Fallback for API 24-28 (or if MediaStore insert returned null)
            var dir = activity.GetExternalFilesDir(global::Android.OS.Environment.DirectoryDownloads)?.AbsolutePath
                      ?? activity.FilesDir?.AbsolutePath
                      ?? Path.GetTempPath();
            Directory.CreateDirectory(dir);
            var target = Path.Combine(dir, fileName);
            File.WriteAllBytes(target, contents);
            Logger.Info($"Exported to {target}");
            ShowToast(activity, $"Saved {fileName}");
        }
        catch (Exception ex)
        {
            Logger.Error($"Export failed for {fileName}", ex);
            ShowToast(activity, $"Could not save {fileName}");
        }
    });

    /// <summary>
    /// Opens Android's document picker and reads the chosen file as a stream, so <c>content://</c> URIs work reliably.
    /// </summary>
    public static async Task<(string Name, byte[] Contents)?> PickFileAsync(IDialogHost host, string extension)
    {
        if (host.TopLevel is not { } top) return null;

        var ext = extension.TrimStart('.');
        var files = await top.StorageProvider.OpenFilePickerAsync(new FilePickerOpenOptions
        {
            Title = Everpoint.App.Localization.Strings.Import_Title,
            AllowMultiple = false,
            FileTypeFilter =
            [
                new FilePickerFileType(Everpoint.App.Localization.Strings.Import_FileType)
                {
                    Patterns = [$"*.{ext}"],
                    MimeTypes = ["*/*"], // Android file pickers often don't recognize custom extensions like .gp
                }
            ],
        });
        if (files.Count == 0) return null;

        var file = files[0];
        await using var stream = await file.OpenReadAsync();
        using var ms = new MemoryStream();
        await stream.CopyToAsync(ms);
        return (file.Name, ms.ToArray());
    }

    private static string GetMimeType(string fileName) => Path.GetExtension(fileName).ToLowerInvariant() switch
    {
        ".wav" => "audio/wav",
        ".mid" or ".midi" => "audio/midi",
        ".txt" => "text/plain",
        ".gp" => "application/octet-stream",
        _ => "application/octet-stream",
    };

    private static void ShowToast(Activity activity, string message) =>
        activity.RunOnUiThread(() => Toast.MakeText(activity, message, ToastLength.Short)?.Show());
}
