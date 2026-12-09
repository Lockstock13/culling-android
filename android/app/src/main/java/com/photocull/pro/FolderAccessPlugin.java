package com.photocull.pro;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import android.content.Context;

import androidx.documentfile.provider.DocumentFile;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONException;

import androidx.exifinterface.media.ExifInterface;
import java.io.OutputStream;
import java.io.InputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import android.os.ParcelFileDescriptor;
import java.util.ArrayList;
import java.util.List;

@CapacitorPlugin(name = "FolderAccess")
public class FolderAccessPlugin extends Plugin {

  @PluginMethod
  public void pickFolder(PluginCall call) {
    Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
    intent.addCategory(Intent.CATEGORY_DEFAULT);
    intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
    intent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
    intent.addFlags(Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
    intent.addFlags(Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);

    getActivity().runOnUiThread(() -> {
      try {
        startActivityForResult(call, intent, "onPickFolderResult");
      } catch (Exception e) {
        call.reject("Failed to open folder picker: " + e.getMessage());
      }
    });
  }

  @ActivityCallback
  private void onPickFolderResult(PluginCall call, ActivityResult result) {
    if (call == null) return;
    if (result.getResultCode() != Activity.RESULT_OK) {
      call.reject("Folder picker canceled");
      return;
    }

    Intent data = result.getData();
    if (data == null || data.getData() == null) {
      call.reject("No folder selected");
      return;
    }

    Uri uri = data.getData();
    final int flags = data.getFlags()
      & (Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
    try {
      getContext().getContentResolver().takePersistableUriPermission(uri, flags);
    } catch (Exception ignored) {}

    DocumentFile dir = DocumentFile.fromTreeUri(getContext(), uri);
    JSObject ret = new JSObject();
    ret.put("uri", uri.toString());
    if (dir != null && dir.getName() != null) {
      ret.put("name", dir.getName());
    }
    call.resolve(ret);
  }

  @PluginMethod
  public void writeFiles(PluginCall call) {
    String uriString = call.getString("uri");
    if (uriString == null) {
      call.reject("Missing uri");
      return;
    }

    JSArray files = call.getArray("files");
    if (files == null) {
      call.reject("Missing files");
      return;
    }

    String folderName = call.getString("folderName");
    Uri uri = Uri.parse(uriString);
    DocumentFile dir = DocumentFile.fromTreeUri(getContext(), uri);
    if (dir == null || !dir.canWrite()) {
      call.reject("Cannot access folder");
      return;
    }

    if (folderName != null && !folderName.trim().isEmpty()) {
      String cleanName = folderName.trim();
      android.util.Log.d("FolderAccess", "Ensuring subfolder: " + cleanName);
      DocumentFile sub = dir.findFile(cleanName);
      if (sub == null || !sub.isDirectory()) {
        sub = dir.createDirectory(cleanName);
        if (sub != null) {
          android.util.Log.d("FolderAccess", "Created new subfolder: " + cleanName);
        } else {
          android.util.Log.e("FolderAccess", "Failed to create subfolder: " + cleanName);
        }
      }
      if (sub != null) {
        dir = sub;
      }
    }

    try {
      for (int i = 0; i < files.length(); i++) {
        JSObject file = JSObject.fromJSONObject(files.getJSONObject(i));
        if (file == null) continue;
        String name = file.getString("name");
        String data = file.getString("data");
        String mime = file.getString("mime");
        if (name == null || data == null) continue;

        DocumentFile existing = dir.findFile(name);
        if (existing != null) existing.delete();

        DocumentFile out = dir.createFile(mime != null ? mime : "application/octet-stream", name);
        if (out == null) continue;

        OutputStream os = getContext().getContentResolver().openOutputStream(out.getUri(), "w");
        if (os == null) continue;
        byte[] bytes = Base64.decode(data, Base64.DEFAULT);
        os.write(bytes);
        os.close();
      }
      call.resolve();
    } catch (JSONException je) {
      call.reject("Invalid file payload");
    } catch (Exception e) {
      call.reject("Write failed: " + e.getMessage());
    }
  }

  private static final int MAX_SCAN_DEPTH = 12;

  private void collectFiles(DocumentFile dir, String prefix, JSArray files, int depth) {
    if (dir == null || depth > MAX_SCAN_DEPTH) return;
    DocumentFile[] children;
    try {
      children = dir.listFiles();
    } catch (Exception e) {
      return;
    }
    for (DocumentFile f : children) {
      if (f == null) continue;
      String name = f.getName();
      if (name == null) continue;
      String rel = prefix.isEmpty() ? name : prefix + "/" + name;
      try {
        if (f.isDirectory()) {
          collectFiles(f, rel, files, depth + 1);
        } else if (f.isFile()) {
          JSObject obj = new JSObject();
          obj.put("name", name);
          obj.put("path", rel);
          obj.put("uri", f.getUri().toString());
          obj.put("size", f.length());
          obj.put("mime", f.getType());
          obj.put("lastModified", f.lastModified());
          files.put(obj);
        }
      } catch (Exception ignored) {
        // Skip entries that disappear or cannot be read.
      }
    }
  }

  @PluginMethod
  public void listFiles(PluginCall call) {
    String uriString = call.getString("uri");
    if (uriString == null) {
      call.reject("Missing uri");
      return;
    }
    Uri uri = Uri.parse(uriString);
    DocumentFile dir = DocumentFile.fromTreeUri(getContext(), uri);
    if (dir == null || !dir.canRead()) {
      call.reject("Cannot access folder");
      return;
    }

    Boolean recursiveArg = call.getBoolean("recursive");
    boolean recursive = recursiveArg == null || recursiveArg;

    JSArray files = new JSArray();
    if (recursive) {
      collectFiles(dir, "", files, 0);
    } else {
      for (DocumentFile f : dir.listFiles()) {
        if (f == null || !f.isFile()) continue;
        JSObject obj = new JSObject();
        obj.put("name", f.getName());
        obj.put("path", f.getName());
        obj.put("uri", f.getUri().toString());
        obj.put("size", f.length());
        obj.put("mime", f.getType());
        obj.put("lastModified", f.lastModified());
        files.put(obj);
      }
    }

    JSObject ret = new JSObject();
    ret.put("files", files);
    call.resolve(ret);
  }

  /**
   * Copy a source content:// URI straight into the destination SAF folder.
   * This avoids marshalling the whole file through a base64 bridge payload.
   */
  @PluginMethod
  public void copyFile(PluginCall call) {
    String sourceUriString = call.getString("sourceUri");
    String destUriString = call.getString("destUri");
    String name = call.getString("name");
    if (sourceUriString == null || destUriString == null || name == null) {
      call.reject("Missing sourceUri, destUri or name");
      return;
    }

    String folderName = call.getString("folderName");
    String mime = call.getString("mime");

    InputStream is = null;
    OutputStream os = null;
    try {
      Uri sourceUri = Uri.parse(sourceUriString);
      Uri destUri = Uri.parse(destUriString);
      DocumentFile dir = DocumentFile.fromTreeUri(getContext(), destUri);
      if (dir == null || !dir.canWrite()) {
        call.reject("Cannot access destination folder");
        return;
      }

      if (folderName != null && !folderName.trim().isEmpty()) {
        String cleanName = folderName.trim();
        DocumentFile sub = dir.findFile(cleanName);
        if (sub == null || !sub.isDirectory()) {
          sub = dir.createDirectory(cleanName);
        }
        if (sub == null) {
          call.reject("Failed to create subfolder: " + cleanName);
          return;
        }
        dir = sub;
      }

      DocumentFile existing = dir.findFile(name);
      if (existing != null) existing.delete();

      DocumentFile out = dir.createFile(mime != null ? mime : "application/octet-stream", name);
      if (out == null) {
        call.reject("Failed to create destination file: " + name);
        return;
      }

      is = getContext().getContentResolver().openInputStream(sourceUri);
      if (is == null) {
        call.reject("Unable to open source file");
        return;
      }
      os = getContext().getContentResolver().openOutputStream(out.getUri(), "w");
      if (os == null) {
        call.reject("Unable to open destination file");
        return;
      }

      byte[] buffer = new byte[65536];
      int read;
      while ((read = is.read(buffer)) != -1) {
        os.write(buffer, 0, read);
      }
      os.flush();
      call.resolve();
    } catch (Exception e) {
      call.reject("Copy failed: " + e.getMessage());
    } finally {
      try { if (is != null) is.close(); } catch (Exception ignored) {}
      try { if (os != null) os.close(); } catch (Exception ignored) {}
    }
  }

  @PluginMethod
  public void readFile(PluginCall call) {
    String uriString = call.getString("uri");
    if (uriString == null) {
      call.reject("Missing uri");
      return;
    }

    try {
      Uri uri = Uri.parse(uriString);
      InputStream is = getContext().getContentResolver().openInputStream(uri);
      if (is == null) {
        call.reject("Unable to open file");
        return;
      }

      ByteArrayOutputStream buffer = new ByteArrayOutputStream();
      byte[] data = new byte[8192];
      int n;
      while ((n = is.read(data)) != -1) {
        buffer.write(data, 0, n);
      }
      is.close();

      String base64 = Base64.encodeToString(buffer.toByteArray(), Base64.NO_WRAP);
      JSObject ret = new JSObject();
      ret.put("data", base64);
      call.resolve(ret);
    } catch (Exception e) {
      call.reject("Read failed: " + e.getMessage());
    }
  }

  @PluginMethod
  public void readFileSlice(PluginCall call) {
    String uriString = call.getString("uri");
    Integer length = call.getInt("length");
    if (uriString == null || length == null) {
      call.reject("Missing uri or length");
      return;
    }

    try {
      Uri uri = Uri.parse(uriString);
      InputStream is = getContext().getContentResolver().openInputStream(uri);
      if (is == null) {
        call.reject("Unable to open file");
        return;
      }

      int max = Math.max(0, length);
      byte[] data = new byte[max];
      int total = 0;
      while (total < max) {
        int read = is.read(data, total, max - total);
        if (read == -1) break;
        total += read;
      }
      is.close();

      String base64 = Base64.encodeToString(data, 0, total, Base64.NO_WRAP);
      JSObject ret = new JSObject();
      ret.put("data", base64);
      call.resolve(ret);
    } catch (Exception e) {
      call.reject("Read failed: " + e.getMessage());
    }
  }

  @PluginMethod
  public void shareFiles(PluginCall call) {
    JSArray files = call.getArray("files");
    if (files == null || files.length() == 0) {
      call.reject("Missing files");
      return;
    }

    try {
      Context ctx = getContext();
      File cacheDir = new File(ctx.getCacheDir(), "share");
      if (!cacheDir.exists()) cacheDir.mkdirs();

      ArrayList<Uri> uris = new ArrayList<>();
      for (int i = 0; i < files.length(); i++) {
        JSObject file = JSObject.fromJSONObject(files.getJSONObject(i));
        if (file == null) continue;
        String name = file.getString("name");
        String data = file.getString("data");
        if (name == null || data == null) continue;

        File outFile = new File(cacheDir, name);
        FileOutputStream fos = new FileOutputStream(outFile);
        byte[] bytes = Base64.decode(data, Base64.DEFAULT);
        fos.write(bytes);
        fos.close();

        String authority = ctx.getPackageName() + ".fileprovider";
        Uri uri = FileProvider.getUriForFile(ctx, authority, outFile);
        uris.add(uri);
      }

      if (uris.isEmpty()) {
        call.reject("No files to share");
        return;
      }

      Intent shareIntent;
      if (uris.size() == 1) {
        shareIntent = new Intent(Intent.ACTION_SEND);
        shareIntent.putExtra(Intent.EXTRA_STREAM, uris.get(0));
      } else {
        shareIntent = new Intent(Intent.ACTION_SEND_MULTIPLE);
        shareIntent.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
      }
      shareIntent.setType("image/*");
      shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

      Intent chooser = Intent.createChooser(shareIntent, "Share Photos");
      chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
      ctx.startActivity(chooser);

      call.resolve();
    } catch (Exception e) {
      call.reject("Share failed: " + e.getMessage());
    }
  }

  /**
   * Share files straight from their content:// URIs. Copies each source into
   * the app cache directory (required for FileProvider) without routing the
   * bytes through the JS bridge as base64.
   */
  @PluginMethod
  public void shareSourceFiles(PluginCall call) {
    JSArray files = call.getArray("files");
    if (files == null || files.length() == 0) {
      call.reject("Missing files");
      return;
    }

    try {
      Context ctx = getContext();
      File cacheDir = new File(ctx.getCacheDir(), "share");
      if (!cacheDir.exists()) cacheDir.mkdirs();

      ArrayList<Uri> uris = new ArrayList<>();
      for (int i = 0; i < files.length(); i++) {
        JSObject file = JSObject.fromJSONObject(files.getJSONObject(i));
        if (file == null) continue;
        String sourceUriString = file.getString("sourceUri");
        String name = file.getString("name");
        if (sourceUriString == null || name == null) continue;

        File outFile = new File(cacheDir, name);
        InputStream is = null;
        FileOutputStream fos = null;
        try {
          is = ctx.getContentResolver().openInputStream(Uri.parse(sourceUriString));
          if (is == null) continue;
          fos = new FileOutputStream(outFile);
          byte[] buffer = new byte[65536];
          int read;
          while ((read = is.read(buffer)) != -1) {
            fos.write(buffer, 0, read);
          }
          fos.flush();
        } finally {
          try { if (is != null) is.close(); } catch (Exception ignored) {}
          try { if (fos != null) fos.close(); } catch (Exception ignored) {}
        }

        String authority = ctx.getPackageName() + ".fileprovider";
        uris.add(FileProvider.getUriForFile(ctx, authority, outFile));
      }

      if (uris.isEmpty()) {
        call.reject("No files to share");
        return;
      }

      Intent shareIntent;
      if (uris.size() == 1) {
        shareIntent = new Intent(Intent.ACTION_SEND);
        shareIntent.putExtra(Intent.EXTRA_STREAM, uris.get(0));
      } else {
        shareIntent = new Intent(Intent.ACTION_SEND_MULTIPLE);
        shareIntent.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
      }
      shareIntent.setType("image/*");
      shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

      Intent chooser = Intent.createChooser(shareIntent, "Share Photos");
      chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
      ctx.startActivity(chooser);

      call.resolve();
    } catch (Exception e) {
      call.reject("Share failed: " + e.getMessage());
    }
  }

  @PluginMethod
  public void updateRating(PluginCall call) {
    String uriString = call.getString("uri");
    Integer rating = call.getInt("rating");
    if (uriString == null || rating == null) {
      call.reject("Missing uri or rating");
      return;
    }

    try {
      Uri uri = Uri.parse(uriString);
      // We need a ParcelFileDescriptor to write metadata in-place via SAF
      ParcelFileDescriptor pfd = getContext().getContentResolver().openFileDescriptor(uri, "rw");
      if (pfd == null) {
        call.reject("Could not open file descriptor");
        return;
      }

      ExifInterface exif = new ExifInterface(pfd.getFileDescriptor());
      // 0-5 stars
      exif.setAttribute("Rating", String.valueOf(rating));
      exif.saveAttributes();
      pfd.close();

      call.resolve();
    } catch (Exception e) {
       android.util.Log.e("FolderAccess", "Failed to update rating for " + uriString, e);
       call.reject("Failed to update rating: " + e.getMessage());
    }
  }
}
