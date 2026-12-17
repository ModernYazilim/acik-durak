import { HStack, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { containerBackground, font, foregroundStyle, frame, lineLimit, monospacedDigit, padding, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { StopWidgetProps } from './types';

// Favori durağın yaklaşan otobüsleri. Süreler widget'ın içinde kendiliğinden geri sayar.
const StopWidget = (props: StopWidgetProps, env: WidgetEnvironment) => {
  'widget';
  const dark = env.colorScheme === 'dark';
  const bg = dark ? '#0F1524' : '#FFFFFF';
  const fg = dark ? '#FFFFFF' : '#0F1524';
  const dim = dark ? '#FFFFFF99' : '#0F152499';
  const small = env.widgetFamily === 'systemSmall';
  const rows = props.rows.filter((r) => r.at > Date.now() - 60000).slice(0, small ? 2 : 3);
  return (
    <VStack alignment="leading" spacing={6} modifiers={[containerBackground(bg, 'widget'), widgetURL(`acikdurak://stop/${props.code}`), frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' })]}>
      <Text modifiers={[font({ weight: 'bold', size: 14 }), foregroundStyle(fg), lineLimit(1)]}>{props.title}</Text>
      {rows.length ? (
        rows.map((r, i) => (
          <HStack key={i} spacing={6}>
            <Text modifiers={[font({ weight: 'heavy', size: 13 }), foregroundStyle(r.color), lineLimit(1)]}>{r.line}</Text>
            {small ? null : <Text modifiers={[font({ size: 12 }), foregroundStyle(dim), lineLimit(1)]}>{r.route}</Text>}
            <Spacer />
            <Text
              timerInterval={{ lower: new Date(props.updated), upper: new Date(Math.max(r.at, props.updated + 1000)) }}
              countsDown
              modifiers={[font({ weight: 'bold', size: 15 }), monospacedDigit(), foregroundStyle(fg), frame({ width: 52, alignment: 'trailing' })]}
            />
          </HStack>
        ))
      ) : (
        <Text modifiers={[font({ size: 12 }), foregroundStyle(dim)]}>{props.empty}</Text>
      )}
      <Spacer />
      <Text modifiers={[font({ size: 10 }), foregroundStyle(dim), padding({ top: 2 })]}>{props.updatedLabel}</Text>
    </VStack>
  );
};

export default createWidget('StopWidget', StopWidget);
