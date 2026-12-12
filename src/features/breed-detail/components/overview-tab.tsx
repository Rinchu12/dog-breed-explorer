import { StyleSheet, View } from 'react-native';

import { Chip } from '@/components/common/chip';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { BreedDetail, Range } from '@/features/breeds/types';
import { t, tOptional, type TranslationKey } from '@/localization';

import { FactList } from './fact-list';
import { HeroImage } from './hero-image';

function formatRange(range: Range | null, key: TranslationKey): string | null {
  if (!range) return null;
  return t(key, { min: range.min, max: range.max });
}

function kennelClubLabel(code: string): string {
  const fullName = tOptional(`kennelClubs.${code}`);
  return fullName ? `${code} · ${fullName}` : code;
}

type Props = { detail: BreedDetail };

export function OverviewTab({ detail }: Props) {
  const coatParts = [detail.coat.length, detail.coat.type].filter(
    (part, index, all): part is string => part !== null && all.indexOf(part) === index,
  );

  return (
    <View style={styles.container}>
      {detail.images[0] ? <HeroImage image={detail.images[0]} breedName={detail.name} /> : null}

      {detail.description ? (
        <View style={styles.section}>
          <ThemedText type="heading" accessibilityRole="header">
            {t('detail.about')}
          </ThemedText>
          <ThemedText>{detail.description}</ThemedText>
        </View>
      ) : null}

      <View style={styles.section}>
        <ThemedText type="heading" accessibilityRole="header">
          {t('detail.lifeSpan')}
        </ThemedText>
        <ThemedText>
          {formatRange(detail.lifeSpan, 'detail.lifeSpanValue') ?? t('common.notAvailable')}
        </ThemedText>
      </View>

      <FactList
        title={t('detail.weight')}
        facts={[
          { label: t('detail.male'), value: formatRange(detail.weightKg.male, 'detail.kgRange') },
          { label: t('detail.female'), value: formatRange(detail.weightKg.female, 'detail.kgRange') },
        ]}
      />

      <FactList
        title={t('detail.height')}
        facts={[
          { label: t('detail.male'), value: formatRange(detail.heightCm.male, 'detail.cmRange') },
          { label: t('detail.female'), value: formatRange(detail.heightCm.female, 'detail.cmRange') },
        ]}
      />

      <FactList
        title={t('detail.origin')}
        facts={[
          { label: t('detail.era'), value: detail.origin.era },
          { label: t('detail.region'), value: detail.origin.region },
          { label: t('detail.country'), value: detail.origin.country },
        ]}
      />

      <FactList
        title={t('detail.coat')}
        facts={[
          { label: t('detail.coat'), value: coatParts.length > 0 ? coatParts.join(' · ') : null },
          {
            label: t('detail.coatColors'),
            value: detail.coat.colors.length > 0 ? detail.coat.colors.join(', ') : null,
          },
        ]}
      />

      <View style={styles.section}>
        <ThemedText type="heading" accessibilityRole="header">
          {t('detail.otherNames')}
        </ThemedText>
        {detail.otherNames.length > 0 ? (
          <View style={styles.tags}>
            {detail.otherNames.map((name) => (
              <Chip key={name} label={name} />
            ))}
          </View>
        ) : (
          <ThemedText themeColor="textSecondary">{t('common.noneListed')}</ThemedText>
        )}
      </View>

      <View style={styles.section}>
        <ThemedText type="heading" accessibilityRole="header">
          {t('detail.recognizedBy')}
        </ThemedText>
        {detail.recognizedBy.length > 0 ? (
          detail.recognizedBy.map((code) => (
            <ThemedText key={code} type="small">
              {`• ${kennelClubLabel(code)}`}
            </ThemedText>
          ))
        ) : (
          <ThemedText themeColor="textSecondary">{t('common.noneListed')}</ThemedText>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.four,
  },
  section: {
    gap: Spacing.two,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
});
