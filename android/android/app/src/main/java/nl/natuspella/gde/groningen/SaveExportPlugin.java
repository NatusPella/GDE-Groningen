package nl.natuspella.gde.groningen;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

// #1610: the Android WebView has no share sheet for files (no navigator.share) and ignores <a download>, so exporting
// a save did nothing. The system "save as" picker lets the player choose where the file goes; no permission needed.
@CapacitorPlugin(name = "SaveExport")
public class SaveExportPlugin extends Plugin {
    @PluginMethod
    public void exportText(PluginCall call) {
        String filename = call.getString("filename");
        if (filename == null || call.getString("text") == null) {
            call.reject("filename en text zijn verplicht");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/json");
        intent.putExtra(Intent.EXTRA_TITLE, filename);
        startActivityForResult(call, intent, "written");
    }

    @ActivityCallback
    private void written(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject out = new JSObject();
        Intent data = result.getData();
        Uri uri = data == null ? null : data.getData();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null) {
            out.put("saved", false);
            call.resolve(out);
            return;
        }
        try (OutputStream os = getContext().getContentResolver().openOutputStream(uri, "wt")) {
            os.write(call.getString("text").getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            call.reject("schrijven mislukt", e);
            return;
        }
        out.put("saved", true);
        call.resolve(out);
    }
}
