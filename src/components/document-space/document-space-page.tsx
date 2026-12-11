import { useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, ScrollView, Text, View, type ScrollViewInstance } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { PAGE_BG } from '@/components/kpi/kpi-helpers';

import { AllTemplatesPanel } from './all-templates-panel';
import { CompanyTemplatePanel } from './company-template-panel';
import { C, usePendingReviews } from './doc-intel-shared';
import { ICONS, Icon } from './doc-intel-ui';
import { ReviewsPanel } from './reviews-panel';

type TabKey = 'company-template' | 'reviews' | 'templates';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'company-template', label: 'Company template' },
  { key: 'reviews', label: 'Template reviews' },
  { key: 'templates', label: 'All templates' },
];

const tabFrom = (tab?: string): TabKey => TABS.find((t) => t.key === tab)?.key ?? 'company-template';

const CountChip = ({ n }: { n: number }) => (
  <View className="ml-1.5 h-5 min-w-5 items-center justify-center rounded-[10px] px-1.5" style={{ backgroundColor: C.red }}>
    <Text className="text-[11px] font-bold text-white">{n}</Text>
  </View>
);

export default function DocumentSpacePage({ tab }: { tab?: string; userName?: string }) {
  const { review } = useLocalSearchParams<{ review?: string }>();
  const current = tabFrom(tab);
  const pending = usePendingReviews().length;

  const reviewId = current === 'reviews' ? review || null : null;
  const openReview = (id: string | null) => router.setParams({ tab: 'reviews', review: id || undefined });

  useEffect(() => {
    if (!reviewId) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      router.setParams({ tab: 'reviews', review: undefined });
      return true;
    });
    return () => sub.remove();
  }, [reviewId]);

  return (
    <View className="flex-1" style={{ backgroundColor: PAGE_BG, minHeight: '100%' }}>
      <View className="w-full max-w-[1150px] self-center p-4 sm:p-6">
        <View className="mb-3">
          <Text className="text-[20px] font-bold" style={{ color: C.navy }}>
            Document Space
          </Text>
          <Text className="mt-0.5 text-[13px]" style={{ color: C.muted }}>
            The look every document is printed in, and the templates your departments publish.
          </Text>
        </View>

        <TabBar current={current} pending={pending} />

        <View className="mt-4">
          {current === 'company-template' && <CompanyTemplatePanel />}
          {current === 'reviews' && <ReviewsPanel openId={reviewId} onOpenChange={openReview} />}
          {current === 'templates' && <AllTemplatesPanel />}
        </View>
      </View>
    </View>
  );
}

function TabBar({ current, pending }: { current: TabKey; pending: number }) {
  const scroll = useRef<ScrollViewInstance>(null);
  const [viewWidth, setViewWidth] = useState(0);
  const [contentWidth, setContentWidth] = useState(0);
  const [offset, setOffset] = useState(0);
  const moreToRight = contentWidth - viewWidth - offset > 4;

  return (
    <View className="flex-row items-center border-b" style={{ borderColor: C.border }}>
      <ScrollView
        ref={scroll}
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="tablist"
        style={{ flex: 1 }}
        onLayout={(e) => setViewWidth(e.nativeEvent.layout.width)}
        onContentSizeChange={(w) => setContentWidth(w)}
        onScroll={(e) => setOffset(e.nativeEvent.contentOffset.x)}
        scrollEventThrottle={32}>
        {TABS.map((t) => {
          const active = t.key === current;
          return (
            <Pressable
              key={t.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => router.setParams({ tab: t.key, review: undefined })}>
              <View className="px-4 pt-2.5">
                <View className="flex-row items-center pb-2.5">
                  <Text className="text-[13px] font-bold" style={{ color: active ? C.indigo : C.slate }}>
                    {t.label}
                  </Text>
                  {t.key === 'reviews' && pending > 0 && <CountChip n={pending} />}
                </View>
                <View className="-mx-4 h-0.5" style={{ backgroundColor: active ? C.indigo : 'transparent' }} />
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
      {moreToRight && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="More tabs"
          hitSlop={8}
          onPress={() => scroll.current?.scrollToEnd({ animated: true })}>
          <View className="px-2.5 py-2">
            <Icon name={ICONS.more} size={18} color={C.slate} />
          </View>
        </Pressable>
      )}
    </View>
  );
}
