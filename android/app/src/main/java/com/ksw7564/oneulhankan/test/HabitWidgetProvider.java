package com.ksw7564.oneulhankan.test;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONArray;

/** Home-screen widget reads only a derived set of completed dates and optional goal.
 * WebView localStorage remains the source of truth for exercise records. */
public final class HabitWidgetProvider extends AppWidgetProvider {
    static final String OPEN_CALENDAR = "com.ksw7564.oneulhankan.OPEN_CALENDAR";
    private static final String PREFS = "workout_habit_widget", DATES = "completed_dates", GOAL = "weekly_goal";
    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }
    static int goal(Context context) { return prefs(context).getInt(GOAL, 0); }
    static void setGoal(Context context, int goal) {
        if (goal < 0 || goal > 7) return;
        prefs(context).edit().putInt(GOAL, goal).apply();
        refresh(context);
    }
    // Reject malformed snapshots entirely. Never write to the original workout data.
    static void replaceDates(Context context, String json) {
        if (json == null || json.length() > 140002) return;
        try {
            JSONArray array = new JSONArray(json);
            if (array.length() > 10000) return;
            Set<String> next = new HashSet<>();
            for (int i = 0; i < array.length(); i++) {
                String s = array.getString(i);
                if (!s.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}") || !LocalDate.parse(s).toString().equals(s)) return;
                next.add(s);
            }
            SharedPreferences p = prefs(context);
            if (!next.equals(p.getStringSet(DATES, java.util.Collections.emptySet()))) {
                // Persist the whole derived snapshot before returning to JS.
                if (!p.edit().putStringSet(DATES, next).commit()) return;
            }
            refresh(context);
        } catch (Exception ignored) { /* retain last good snapshot; logging would disclose dates */ }
    }
    static void refresh(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, HabitWidgetProvider.class));
        if (ids.length > 0) manager.updateAppWidget(ids, views(context));
    }
    private static RemoteViews views(Context context) {
        SharedPreferences p = prefs(context);
        Set<LocalDate> dates = new HashSet<>();
        for (String s : p.getStringSet(DATES, java.util.Collections.emptySet())) {
            try { dates.add(LocalDate.parse(s)); } catch (RuntimeException ignored) {}
        }
        WorkoutHabit habit = new WorkoutHabit(dates, LocalDate.now(), goal(context));
        RemoteViews view = new RemoteViews(context.getPackageName(), R.layout.habit_widget);
        view.setTextViewText(R.id.habit_title, habit.title());
        view.setTextViewText(R.id.habit_count, habit.count());
        view.setTextViewText(R.id.habit_caption, habit.caption());
        Intent open = new Intent(context, MainActivity.class).setAction(OPEN_CALENDAR)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        view.setOnClickPendingIntent(R.id.habit_root, PendingIntent.getActivity(context, 713, open,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        return view;
    }
    @Override public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        manager.updateAppWidget(ids, views(context));
    }
    @Override public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager,
            int id, android.os.Bundle options) { manager.updateAppWidget(id, views(context)); }
    @Override public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        String action = intent.getAction();
        if (Intent.ACTION_DATE_CHANGED.equals(action) || Intent.ACTION_TIME_CHANGED.equals(action)
            || Intent.ACTION_TIMEZONE_CHANGED.equals(action) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) refresh(context);
    }
}
