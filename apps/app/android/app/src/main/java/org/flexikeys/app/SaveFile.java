package org.flexikeys.app;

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
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** "Download my child's data": a web view cannot download a file the page made itself. The parent picks the place.
 * Called by apps/web/src/features/parent/lib.ts: `save({ name, type, text })` → `{ saved }`. */
@CapacitorPlugin(name = "SaveFile")
public class SaveFile extends Plugin {

    @PluginMethod
    public void save(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(call.getString("type", "application/json"))
            .putExtra(Intent.EXTRA_TITLE, call.getString("name", "flexikeys.json"));
        startActivityForResult(call, intent, "placePicked");
    }

    @ActivityCallback
    private void placePicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri place = result.getData() == null ? null : result.getData().getData();
        boolean save = result.getResultCode() == Activity.RESULT_OK && place != null;
        if (save) {
            try (OutputStream out = getContext().getContentResolver().openOutputStream(place)) {
                out.write(call.getString("text", "").getBytes(StandardCharsets.UTF_8));
            } catch (IOException | RuntimeException e) {
                call.reject("not_saved");
                return;
            }
        }
        call.resolve(new JSObject().put("saved", save));
    }
}
