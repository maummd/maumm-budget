package com.maumm.budget;

import android.app.Notification;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.provider.Settings;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.regex.Pattern;

/**
 * 결제 알림 자동 기록.
 * 사용자가 '알림 접근'을 허용하면, 카드 · 은행 · 페이 앱과 문자 앱의 알림 중
 * '금액(원) + 승인/결제/출금/입금' 이 들어 있는 것만 이 휴대폰 안에 잠시 모아 둡니다.
 * 앱 화면이 열리면 pull()로 가져가 가계부에 적고, 여기서는 바로 지웁니다.
 * 다른 알림(대화 · 인증번호 · 광고)은 읽어도 저장하지 않습니다. 서버로 직접 보내지 않습니다.
 */
public class NotiService extends NotificationListenerService {
    private static final String PREF = "mb_noti", KEY = "q";
    private static final int MAX = 300;
    private static final Pattern MONEY = Pattern.compile("[0-9][0-9,]*\\s*원|USD|JPY|EUR");
    private static final Pattern PAY = Pattern.compile("승인|결제|출금|입금|사용|이체|취소");
    private static final Pattern SKIP = Pattern.compile("인증번호|본인확인|\\(광고\\)|광고\\)|대출|이벤트");

    public static boolean enabled(Context c) {
        String flat = Settings.Secure.getString(c.getContentResolver(), "enabled_notification_listeners");
        return flat != null && flat.contains(new ComponentName(c, NotiService.class).flattenToString());
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        try {
            if (sbn == null || getPackageName().equals(sbn.getPackageName())) return;
            Notification n = sbn.getNotification();
            if (n == null) return;
            Bundle ex = n.extras;
            String title = s(ex.getCharSequence(Notification.EXTRA_TITLE));
            String text = s(ex.getCharSequence(Notification.EXTRA_BIG_TEXT));
            if (text.isEmpty()) text = s(ex.getCharSequence(Notification.EXTRA_TEXT));
            String all = title + "\n" + text;
            if (!MONEY.matcher(all).find() || !PAY.matcher(all).find() || SKIP.matcher(all).find()) return;
            JSONObject o = new JSONObject();
            o.put("pkg", sbn.getPackageName());
            o.put("title", title);
            o.put("text", text.length() > 600 ? text.substring(0, 600) : text);
            o.put("at", sbn.getPostTime());
            add(this, o);
        } catch (Exception ignored) { }
    }

    private static String s(CharSequence c) { return c == null ? "" : c.toString().trim(); }

    private static synchronized void add(Context c, JSONObject o) throws Exception {
        SharedPreferences p = c.getSharedPreferences(PREF, MODE_PRIVATE);
        JSONArray a = new JSONArray(p.getString(KEY, "[]"));
        // 같은 알림이 고쳐져 다시 오면 (같은 글) 한 번만
        for (int i = Math.max(0, a.length() - 20); i < a.length(); i++) {
            JSONObject b = a.getJSONObject(i);
            if (b.optString("text").equals(o.optString("text")) && Math.abs(b.optLong("at") - o.optLong("at")) < 600000) return;
        }
        a.put(o);
        while (a.length() > MAX) a.remove(0);
        p.edit().putString(KEY, a.toString()).apply();
    }

    public static synchronized String drain(Context c) {
        SharedPreferences p = c.getSharedPreferences(PREF, MODE_PRIVATE);
        String v = p.getString(KEY, "[]");
        p.edit().putString(KEY, "[]").apply();
        return v;
    }

    public static synchronized void restore(Context c, String json) {
        try {
            SharedPreferences p = c.getSharedPreferences(PREF, MODE_PRIVATE);
            JSONArray back = new JSONArray(json == null ? "[]" : json), cur = new JSONArray(p.getString(KEY, "[]"));
            for (int i = 0; i < cur.length(); i++) back.put(cur.get(i));
            p.edit().putString(KEY, back.toString()).apply();
        } catch (Exception ignored) { }
    }
}
