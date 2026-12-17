import { HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { background, containerBackground, font, foregroundStyle, frame, lineLimit, monospacedDigit, padding, shapes, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { StopWidgetProps } from './types';

// Favori durağın yaklaşan otobüsleri: lacivert zemin, kırmızı ikonlu başlık, hat rengiyle dolu rozetler.
// Süreler widget'ın içinde kendiliğinden geri sayar.
const StopWidget = (props: StopWidgetProps, env: WidgetEnvironment) => {
  'widget';
  const small = env.widgetFamily === 'systemSmall';
  const rows = props.rows.filter((r) => r.at > Date.now() - 60000).slice(0, small ? 2 : 3);
  return (
    <VStack
      alignment="leading"
      spacing={5}
      modifiers={[
        containerBackground({ type: 'linearGradient', colors: ['#1B2A57', '#101C3A'], startPoint: { x: 0, y: 0 }, endPoint: { x: 1, y: 1 } }, 'widget'),
        widgetURL(`acikdurak://stop/${props.code}`),
        frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' }),
      ]}>
      <HStack spacing={7} modifiers={[padding({ bottom: 3 })]}>
        <Image systemName="bus.fill" size={14} color="#FFFFFF" modifiers={[frame({ width: 26, height: 26 }), background('#E3141E', shapes.roundedRectangle({ cornerRadius: 8 }))]} />
        <VStack alignment="leading" spacing={0}>
          <Text modifiers={[font({ weight: 'bold', size: 14 }), foregroundStyle('#FFFFFF'), lineLimit(1)]}>{props.title}</Text>
          <Text modifiers={[font({ size: 10 }), foregroundStyle('#8C96B0'), lineLimit(1)]}>{props.updatedLabel}</Text>
        </VStack>
      </HStack>
      {rows.length ? (
        rows.map((r, i) => (
          <HStack key={i} spacing={6} modifiers={[padding({ horizontal: 6, vertical: 5 }), background(i === 0 ? '#1F2D55' : '#18254A', shapes.roundedRectangle({ cornerRadius: 10 }))]}>
            <Text modifiers={[font({ weight: 'heavy', size: 12 }), foregroundStyle('#FFFFFF'), lineLimit(1), padding({ vertical: 2 }), frame({ width: 46 }), background(r.color, shapes.roundedRectangle({ cornerRadius: 6 }))]}>{r.line}</Text>
            {small ? null : <Text modifiers={[font({ size: 11 }), foregroundStyle('#C9D0E2'), lineLimit(1)]}>{r.route}</Text>}
            <Spacer />
            <Text
              timerInterval={{ lower: new Date(props.updated), upper: new Date(Math.max(r.at, props.updated + 1000)) }}
              countsDown
              modifiers={[font({ weight: 'bold', size: 15 }), monospacedDigit(), foregroundStyle(i === 0 ? '#FFC83D' : '#FFFFFF'), frame({ width: 50, alignment: 'trailing' })]}
            />
          </HStack>
        ))
      ) : (
        <Text modifiers={[font({ size: 12 }), foregroundStyle('#C9D0E2')]}>{props.empty}</Text>
      )}
      <Spacer />
    </VStack>
  );
};

export default createWidget('StopWidget', StopWidget);
