import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { useSettings } from '../../../context/SettingsContext';
import { subscribeUserContent } from '../../../lib/firestore';
import { ContentItem } from '../../../types/content';
import { StatusBadge, PlatformBadge } from '../../../components/ui/Badges';
import { Button, FloatingActionButton } from '../../../components/ui/Buttons';
import {
  getWeekDays,
  getWeekRangeLabel,
  addWeeks,
  subWeeks,
  isSameDay,
  checkIsToday,
  format,
  formatTimeOnly,
} from '../../../lib/date';
import { ChevronLeft, ChevronRight, Plus, Clock } from 'lucide-react';

const HOURS = [
  '08:00', '09:00', '10:00', '11:00', '12:00',
  '13:00', '14:00', '15:00', '16:00', '17:00',
  '18:00', '19:00', '20:00', '21:00', '22:00',
];

export const CalendarPage: React.FC = () => {
  const { user } = useAuth();
  const { timezone } = useSettings();
  const navigate = useNavigate();

  const [currentWeekReference, setCurrentWeekReference] = useState<Date>(new Date());
  const [items, setItems] = useState<ContentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMobileDate, setSelectedMobileDate] = useState<Date>(new Date());

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    const unsubscribe = subscribeUserContent(
      user.uid,
      (fetched) => {
        setItems(fetched);
        setLoading(false);
      },
      (err) => {
        console.error('Calendar items load error:', err);
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, [user]);

  const weekDays = useMemo(() => getWeekDays(currentWeekReference), [currentWeekReference]);
  const weekRangeLabel = useMemo(() => getWeekRangeLabel(currentWeekReference), [currentWeekReference]);

  const timedItems = useMemo(() => {
    return items.filter((item) => {
      if (item.status === 'scheduled') return Boolean(item.scheduledAt);
      if (item.status === 'live') return Boolean(item.publishedAt);
      return false;
    });
  }, [items]);

  const getEventsForDay = (day: Date) => {
    return timedItems.filter((item) => {
      const targetIso = item.status === 'scheduled' ? item.scheduledAt : item.publishedAt;
      if (!targetIso) return false;
      const eventDate = new Date(targetIso);
      return isSameDay(day, eventDate);
    });
  };

  const handlePrevWeek = () => setCurrentWeekReference((prev) => subWeeks(prev, 1));
  const handleNextWeek = () => setCurrentWeekReference((prev) => addWeeks(prev, 1));
  const handleToday = () => {
    const today = new Date();
    setCurrentWeekReference(today);
    setSelectedMobileDate(today);
  };

  const handleCreateAtSlot = (day: Date, hourStr?: string) => {
    const slotDate = new Date(day);
    if (hourStr) {
      const [hour] = hourStr.split(':').map(Number);
      slotDate.setHours(hour, 0, 0, 0);
    } else {
      slotDate.setHours(12, 0, 0, 0);
    }

    navigate('/content/new', {
      state: {
        prefillDate: slotDate.toISOString(),
        from: '/calendar',
      },
    });
  };

  const handleEventClick = (item: ContentItem) => {
    navigate(`/content/${item.id}`, {
      state: { from: '/calendar' },
    });
  };

  const selectedDateEvents = useMemo(
    () => getEventsForDay(selectedMobileDate),
    [selectedMobileDate, timedItems]
  );

  return (
    <div className="flex-1 flex flex-col min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
      {/* Header */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#4F6354] dark:text-[#8FB49B] mb-1">
            <span className="w-3 h-[1.5px] bg-[#19422D] dark:bg-[#6EE7A8] inline-block" aria-hidden="true" />
            <span>Scheduling Workspace</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#142018] dark:text-[#ECF2EE]">
              Content calendar
            </h1>
            <span className="text-xs px-2.5 py-0.5 rounded-md bg-white dark:bg-[#17221C] border border-[#DCE0D5] dark:border-[#2B3B31] text-[#5A665E] dark:text-[#98A89E] font-mono">
              {timezone}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#5A665E] dark:text-[#98A89E] mt-1">
            Weekly publication schedule from Monday to Sunday.
          </p>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <div className="flex items-center bg-white dark:bg-[#17221C] rounded-lg border border-[#DCE0D5] dark:border-[#2B3B31] p-0.5 shadow-xs">
            <button
              type="button"
              onClick={handlePrevWeek}
              className="p-1.5 text-[#5A665E] hover:text-[#142018] hover:bg-[#F3F5EF] dark:text-[#98A89E] dark:hover:text-[#ECF2EE] dark:hover:bg-[#1E2C24] rounded-md cursor-pointer transition-colors"
              aria-label="Previous week"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleToday}
              className="px-3 py-1 text-xs font-semibold text-[#19422D] dark:text-[#6EE7A8] hover:bg-[#F3F5EF] dark:hover:bg-[#1E2C24] rounded-md cursor-pointer transition-colors"
            >
              Today
            </button>
            <button
              type="button"
              onClick={handleNextWeek}
              className="p-1.5 text-[#5A665E] hover:text-[#142018] hover:bg-[#F3F5EF] dark:text-[#98A89E] dark:hover:text-[#ECF2EE] dark:hover:bg-[#1E2C24] rounded-md cursor-pointer transition-colors"
              aria-label="Next week"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="px-3 py-2 bg-white dark:bg-[#17221C] rounded-lg border border-[#DCE0D5] dark:border-[#2B3B31] text-xs font-semibold text-[#142018] dark:text-[#ECF2EE] shadow-xs">
            {weekRangeLabel}
          </div>

          <Button
            variant="filled"
            size="md"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => handleCreateAtSlot(new Date())}
            className="hidden md:inline-flex"
          >
            Add content
          </Button>
        </div>
      </header>

      {loading ? (
        <div className="flex flex-col items-center justify-center p-16 gap-3">
          <div className="w-7 h-7 border-2 border-[#19422D] dark:border-[#6EE7A8] border-t-transparent rounded-full animate-spin" />
          <span className="text-xs text-[#5A665E] dark:text-[#98A89E]">Syncing schedule...</span>
        </div>
      ) : (
        <>
          {/* DESKTOP VIEW: 7-Column Weekly Grid */}
          <div className="hidden md:flex flex-col bg-white dark:bg-[#17221C] rounded-xl border border-[#E4E6DE] dark:border-[#28362D] shadow-xs overflow-hidden">
            {/* Days Header */}
            <div className="grid grid-cols-8 border-b border-[#E4E6DE] dark:border-[#28362D] bg-[#F6F7F2] dark:bg-[#141E19]">
              <div className="p-3 text-center text-[11px] font-semibold uppercase tracking-wider text-[#5A665E] dark:text-[#98A89E] border-r border-[#ECEEE7] dark:border-[#26362C] flex items-center justify-center">
                Time
              </div>

              {weekDays.map((day) => {
                const isDayToday = checkIsToday(day);
                return (
                  <div
                    key={day.toISOString()}
                    className={`p-3 text-center border-r border-[#ECEEE7] dark:border-[#26362C] last:border-r-0 ${
                      isDayToday ? 'bg-[#E9F1E5]/70 dark:bg-[#1D3E2C]/40' : ''
                    }`}
                  >
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5A665E] dark:text-[#98A89E] block">
                      {format(day, 'EEE')}
                    </span>
                    <span
                      className={`inline-flex items-center justify-center w-7 h-7 text-sm font-bold rounded-full mt-1 tabular-nums ${
                        isDayToday
                          ? 'bg-[#19422D] text-white dark:bg-[#2B6E4B] shadow-xs'
                          : 'text-[#142018] dark:text-[#ECF2EE]'
                      }`}
                    >
                      {format(day, 'd')}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Hourly Grid */}
            <div className="flex flex-col divide-y divide-[#ECEEE7] dark:divide-[#26362C] max-h-[640px] overflow-y-auto">
              {HOURS.map((hour) => (
                <div key={hour} className="grid grid-cols-8 min-h-[68px]">
                  <div className="p-2.5 text-right text-xs font-mono text-[#5A665E] dark:text-[#98A89E] border-r border-[#ECEEE7] dark:border-[#26362C] select-none bg-[#FAFBF7] dark:bg-[#141E19]/50">
                    {hour}
                  </div>

                  {weekDays.map((day) => {
                    const dayEvents = getEventsForDay(day).filter((item) => {
                      const targetIso = item.status === 'scheduled' ? item.scheduledAt : item.publishedAt;
                      if (!targetIso) return false;
                      const eventHour = format(new Date(targetIso), 'HH');
                      return eventHour === hour.split(':')[0];
                    });

                    const isDayToday = checkIsToday(day);

                    return (
                      <div
                        key={`${day.toISOString()}-${hour}`}
                        onClick={() => handleCreateAtSlot(day, hour)}
                        className={`p-1.5 border-r border-[#ECEEE7] dark:border-[#26362C] last:border-r-0 transition-colors hover:bg-[#F6F7F2] dark:hover:bg-[#1C2921] cursor-pointer ${
                          isDayToday ? 'bg-[#EEF4EA]/45 dark:bg-[#1D3E2C]/15' : ''
                        }`}
                        title={`Click to schedule content on ${format(day, 'EEE, MMM d')} at ${hour}`}
                      >
                        {dayEvents.map((event) => (
                          <div
                            key={event.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEventClick(event);
                            }}
                            className={`p-2 rounded-lg border text-xs flex flex-col gap-1 transition-all hover:shadow-xs cursor-pointer mb-1 ${
                              event.status === 'live'
                                ? 'bg-[#E9F4EA] border-[#C4E0C8] text-[#1B5E31] dark:bg-[#133120] dark:border-[#2C5A41] dark:text-[#86EFAC]'
                                : 'bg-[#EBF2FB] border-[#C9DCF5] text-[#22508C] dark:bg-[#172B44] dark:border-[#294B75] dark:text-[#93C5FD]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-mono text-[10px] font-semibold tabular-nums">
                                {formatTimeOnly(
                                  event.status === 'scheduled' ? event.scheduledAt : event.publishedAt
                                )}
                              </span>
                              <StatusBadge status={event.status} size="sm" />
                            </div>

                            <span className="font-semibold text-xs text-[#142018] dark:text-[#ECF2EE] truncate">
                              {event.title}
                            </span>

                            {(event.tiktokLink || event.youtubeLink) && (
                              <div className="flex items-center gap-1 mt-0.5">
                                {event.tiktokLink && <PlatformBadge platform="tiktok" />}
                                {event.youtubeLink && <PlatformBadge platform="youtube" />}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* MOBILE VIEW */}
          <div className="md:hidden flex flex-col gap-4">
            <div className="bg-white dark:bg-[#17221C] rounded-xl p-2 border border-[#E4E6DE] dark:border-[#28362D] flex items-center justify-between gap-1 shadow-xs">
              {weekDays.map((day) => {
                const isSelected = isSameDay(day, selectedMobileDate);
                const isDayToday = checkIsToday(day);
                const hasEvents = getEventsForDay(day).length > 0;

                return (
                  <button
                    key={day.toISOString()}
                    type="button"
                    onClick={() => setSelectedMobileDate(day)}
                    className={`flex-1 flex flex-col items-center py-2 px-1 rounded-lg transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#19422D] text-white dark:bg-[#2B6E4B] shadow-xs font-semibold'
                        : isDayToday
                        ? 'bg-[#E9F1E5] text-[#19422D] dark:bg-[#1D3E2C] dark:text-[#6EE7A8]'
                        : 'text-[#5A665E] dark:text-[#98A89E] hover:bg-[#F3F5EF] dark:hover:bg-[#1E2C24]'
                    }`}
                  >
                    <span className="text-[10px] uppercase font-medium">
                      {format(day, 'EEE')}
                    </span>
                    <span className="text-sm font-bold mt-0.5 tabular-nums">{format(day, 'd')}</span>
                    {hasEvents && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full mt-1 ${
                          isSelected ? 'bg-white' : 'bg-[#19422D] dark:bg-[#6EE7A8]'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between px-1">
              <div>
                <h3 className="text-base font-bold text-[#142018] dark:text-[#ECF2EE]">
                  {format(selectedMobileDate, 'EEEE, MMM d, yyyy')}
                </h3>
                <span className="text-xs text-[#5A665E] dark:text-[#98A89E]">
                  {selectedDateEvents.length}{' '}
                  {selectedDateEvents.length === 1 ? 'event scheduled' : 'events scheduled'}
                </span>
              </div>
            </div>

            {selectedDateEvents.length === 0 ? (
              <div className="bg-white dark:bg-[#17221C] rounded-xl p-8 border border-[#E4E6DE] dark:border-[#28362D] text-center flex flex-col items-center gap-3 shadow-xs">
                <Clock className="w-7 h-7 text-[#8A968E] dark:text-[#6B7C71]" />
                <div>
                  <p className="text-sm font-semibold text-[#142018] dark:text-[#ECF2EE]">
                    No scheduled content for this day
                  </p>
                  <p className="text-xs text-[#5A665E] dark:text-[#98A89E] mt-1">
                    Tap the + button below to schedule content on {format(selectedMobileDate, 'MMM d')}.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {selectedDateEvents.map((event) => {
                  const targetIso =
                    event.status === 'scheduled' ? event.scheduledAt : event.publishedAt;
                  const timeStr = formatTimeOnly(targetIso);

                  return (
                    <div
                      key={event.id}
                      onClick={() => handleEventClick(event)}
                      className="bg-white dark:bg-[#17221C] rounded-xl p-4 border border-[#E4E6DE] dark:border-[#28362D] flex flex-col gap-2.5 active:scale-[0.99] transition-transform cursor-pointer shadow-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#19422D] dark:text-[#6EE7A8] bg-[#E9F1E5] dark:bg-[#1D3E2C] px-2.5 py-0.5 rounded-md tabular-nums">
                            {timeStr || 'Timed'}
                          </span>
                          <StatusBadge status={event.status} size="sm" />
                        </div>

                        <div className="flex items-center gap-1.5">
                          {event.tiktokLink && <PlatformBadge platform="tiktok" />}
                          {event.youtubeLink && <PlatformBadge platform="youtube" />}
                        </div>
                      </div>

                      <h4 className="text-base font-semibold text-[#142018] dark:text-[#ECF2EE]">
                        {event.title}
                      </h4>

                      {event.description && (
                        <p className="text-xs text-[#5A665E] dark:text-[#98A89E] line-clamp-2">
                          {event.description}
                        </p>
                      )}

                      <div className="flex items-center justify-between pt-2 border-t border-[#ECEEE7] dark:border-[#26362C] text-xs text-[#5A665E] dark:text-[#98A89E]">
                        <span>
                          {event.checklist?.filter((c) => c.completed).length || 0}/
                          {event.checklist?.length || 0} tasks done
                        </span>
                        <span className="text-[#19422D] dark:text-[#6EE7A8] font-medium">
                          Details →
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {/* Mobile Floating Action Button */}
      <div className="md:hidden">
        <FloatingActionButton
          icon={<Plus className="w-5 h-5" />}
          label="Add Content"
          onClick={() => handleCreateAtSlot(selectedMobileDate)}
        />
      </div>
    </div>
  );
};
