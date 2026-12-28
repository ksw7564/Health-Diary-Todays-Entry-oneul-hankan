package com.ksw7564.oneulhankan.test;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.HashSet;
import java.util.Set;

/** Pure local-date calculation; no clock, Android UI or storage dependency. */
final class WorkoutHabit {
    final int monthDays, weekDays, goal;
    final Long daysSince;
    WorkoutHabit(Collection<LocalDate> dates, LocalDate today, int requestedGoal) {
        goal = requestedGoal >= 1 && requestedGoal <= 7 ? requestedGoal : 0;
        LocalDate monday = today.minusDays(today.getDayOfWeek().getValue() - 1);
        Set<LocalDate> unique = new HashSet<>(dates);
        int month = 0, week = 0;
        LocalDate latest = null;
        for (LocalDate date : unique) {
            if (date.isAfter(today)) continue;
            if (date.getYear() == today.getYear() && date.getMonth() == today.getMonth()) month++;
            if (!date.isBefore(monday)) week++;
            if (latest == null || date.isAfter(latest)) latest = date;
        }
        monthDays = month;
        weekDays = week;
        daysSince = latest == null ? null : ChronoUnit.DAYS.between(latest, today);
    }
    String title() { return goal == 0 ? "이번 달 운동" : "이번 주 운동"; }
    String count() { return goal == 0 ? monthDays + " 일" : weekDays + "/" + goal + " 회"; }
    String caption() {
        if (goal == 0) {
            if (daysSince == null) return "첫 한칸을 채워요";
            if (daysSince == 0) return "오늘 운동 완료";
            if (daysSince == 1) return "최근 운동 어제";
            return "최근 운동 " + daysSince + "일 전";
        }
        if (weekDays < goal) return "목표까지 " + (goal - weekDays) + "회";
        return weekDays == goal ? "목표 달성" : "목표 초과 달성";
    }
}
