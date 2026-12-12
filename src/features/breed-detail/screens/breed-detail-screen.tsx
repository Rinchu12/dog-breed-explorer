import { Stack } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Banner } from '@/components/common/banner';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorBoundary } from '@/components/common/error-boundary';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import type { BreedDetail } from '@/features/breeds/types';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/localization';

import { DetailTabs, type DetailTab } from '../components/detail-tabs';
import { GalleryTab } from '../components/gallery-tab';
import { OverviewTab } from '../components/overview-tab';
import { TraitsTab } from '../components/traits-tab';
import { useBreedDetail } from '../hooks/use-breed-detail';

function TabContent({ tab, detail, width }: { tab: DetailTab; detail: BreedDetail; width: number }) {
  switch (tab) {
    case 'overview':
      return <OverviewTab detail={detail} />;
    case 'traits':
      return <TraitsTab detail={detail} />;
    case 'gallery':
      return <GalleryTab detail={detail} width={width} />;
  }
}

export function BreedDetailScreen({ id }: { id: string }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const state = useBreedDetail(id);
  const [tab, setTab] = useState<DetailTab>('overview');
  const contentWidth = Math.min(windowWidth, MaxContentWidth) - Spacing.three * 2;

  if (state.status === 'loading') {
    return (
      <View style={[styles.screen, { backgroundColor: theme.background }]}>
        <Stack.Screen options={{ title: '' }} />
        <EmptyState loading title={t('common.loading')} />
      </View>
    );
  }

  if (state.status === 'not-found') {
    return (
      <View style={[styles.screen, { backgroundColor: theme.background }]}>
        <Stack.Screen options={{ title: '' }} />
        <EmptyState title={t('detail.notFoundTitle')} body={t('detail.notFoundBody')} />
      </View>
    );
  }

  const { detail, refreshing } = state;
  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <Stack.Screen options={{ title: detail.name }} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.four }]}
        stickyHeaderIndices={[0]}>
        <View style={[styles.tabs, { backgroundColor: theme.background }]}>
          <DetailTabs value={tab} onChange={setTab} />
          {refreshing ? <Banner tone="info" message={t('detail.refreshing')} /> : null}
        </View>
        <ErrorBoundary resetKey={`${id}:${tab}`}>
          <TabContent tab={tab} detail={detail} width={contentWidth} />
        </ErrorBoundary>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.three,
    gap: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  tabs: {
    paddingVertical: Spacing.two,
    gap: Spacing.two,
  },
});
