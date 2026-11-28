package com.mytasks.app;

import android.app.AlarmManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.AlarmClock;
import android.provider.Settings;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.util.ArrayList;

/**
 * DoIT 原生桥：
 * 1. 电池白名单 —— 防止国产 ROM 杀后台导致本地通知不响
 * 2. 写入系统闹钟 —— AlarmClock intent，最不会被杀的提醒通道
 * 3. 打开系统时钟的闹钟列表
 */
@CapacitorPlugin(name = "DoitBridge")
public class DoitBridge extends Plugin {

    /** 当前 app 是否已在电池优化白名单里 */
    @PluginMethod
    public void isBatteryIgnored(PluginCall call) {
        PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
        String pkg = getContext().getPackageName();
        JSObject res = new JSObject();
        res.put("ignored", pm != null && pm.isIgnoringBatteryOptimizations(pkg));
        call.resolve(res);
    }

    /** 弹系统对话框申请加入电池优化白名单 */
    @PluginMethod
    public void requestBatteryIgnore(PluginCall call) {
        try {
            PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
            String pkg = getContext().getPackageName();
            if (pm == null || pm.isIgnoringBatteryOptimizations(pkg)) {
                JSObject res = new JSObject();
                res.put("ignored", true);
                call.resolve(res);
                return;
            }
            Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
            intent.setData(Uri.parse("package:" + pkg));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            JSObject res = new JSObject();
            res.put("ignored", false);
            res.put("requested", true);
            call.resolve(res);
        } catch (Exception e) {
            call.reject("跳转失败：" + e.getMessage());
        }
    }

    /**
     * 写入系统时钟的闹钟。
     * days: JSArray<Integer>，1=周一…7=周日；传空数组 = 一次性闹钟
     * skipUi: true 需要应用持有 SET_ALARM 权限，直接静默建闹钟
     */
    @PluginMethod
    public void setClockAlarm(PluginCall call) {
        try {
            Integer hour = call.getInt("hour");
            Integer minute = call.getInt("minute");
            String label = call.getString("label", "DoIT");
            Boolean skipUi = call.getBoolean("skipUi", true);
            JSArray daysArg = call.getArray("days");
            if (hour == null || minute == null) {
                call.reject("缺少 hour/minute");
                return;
            }

            Intent intent = new Intent(AlarmClock.ACTION_SET_ALARM);
            intent.putExtra(AlarmClock.EXTRA_HOUR, hour);
            intent.putExtra(AlarmClock.EXTRA_MINUTES, minute);
            intent.putExtra(AlarmClock.EXTRA_MESSAGE, label);
            if (skipUi) intent.putExtra(AlarmClock.EXTRA_SKIP_UI, true);
            if (daysArg != null) {
                ArrayList<Integer> days = new ArrayList<>();
                for (Object o : daysArg.toList()) {
                    if (o instanceof Number) days.add(((Number) o).intValue());
                }
                if (!days.isEmpty()) {
                    intent.putExtra(AlarmClock.EXTRA_DAYS, days);
                }
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);

            JSObject res = new JSObject();
            res.put("ok", true);
            call.resolve(res);
        } catch (Exception e) {
            call.reject("写入闹钟失败：" + e.getMessage());
        }
    }

    /** 打开系统时钟的闹钟列表（用户在这里管理/删除闹钟） */
    @PluginMethod
    public void showAlarms(PluginCall call) {
        try {
            Intent intent = new Intent(AlarmClock.ACTION_SHOW_ALARMS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("打开时钟失败：" + e.getMessage());
        }
    }
}
