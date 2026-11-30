package kz.planner.diary;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.widget.RemoteViews;

/** Виджет на главный экран: «Мой день», голосовой ввод, новая задача. */
public class QuickWidget extends AppWidgetProvider {
    private static PendingIntent link(Context ctx, String action, int code) {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("ezhednevnik://" + action), ctx, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(ctx, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) {
            RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_quick);
            v.setOnClickPendingIntent(R.id.w_today, link(ctx, "today", 1));
            v.setOnClickPendingIntent(R.id.w_voice, link(ctx, "voice", 2));
            v.setOnClickPendingIntent(R.id.w_add, link(ctx, "add", 3));
            mgr.updateAppWidget(id, v);
        }
    }
}
