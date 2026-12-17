import { HStack, Image, ProgressView, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { font, foregroundStyle, frame, labelsHidden, lineLimit, monospacedDigit, padding, progressViewStyle, tint } from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets';

import type { ArrivalActivityProps } from './types';

// Kilit ekranında ve Dynamic Island'da takip edilen otobüs: varışa kalan süre kendiliğinden geri sayar
const ArrivalActivity = (props: ArrivalActivityProps, _env: LiveActivityEnvironment) => {
  'widget';
  const start = new Date(props.start);
  const end = new Date(Math.max(props.at, props.start + 1000));
  const timer = (size: number) => (
    <Text timerInterval={{ lower: start, upper: end }} countsDown modifiers={[font({ weight: 'bold', size }), monospacedDigit(), foregroundStyle('#FFFFFF')]} />
  );
  return {
    banner: (
      <VStack alignment="leading" spacing={8} modifiers={[padding({ all: 16 })]}>
        <HStack spacing={8}>
          <Text modifiers={[font({ weight: 'heavy', size: 17 }), foregroundStyle(props.color)]}>{props.line}</Text>
          <Text modifiers={[font({ size: 14 }), foregroundStyle('#FFFFFFCC'), lineLimit(1)]}>{props.route}</Text>
          <Spacer />
          {timer(26)}
        </HStack>
        <ProgressView
          timerInterval={{ lower: start, upper: end }}
          countsDown={false}
          modifiers={[progressViewStyle('linear'), tint(props.color), labelsHidden(), frame({ maxWidth: Infinity })]}
        />
        <HStack>
          <Text modifiers={[font({ size: 13 }), foregroundStyle('#FFFFFFCC'), lineLimit(1)]}>{`${props.label} ${props.stop}`}</Text>
          <Spacer />
          <Text modifiers={[font({ size: 13 }), foregroundStyle('#FFFFFFCC')]}>{props.status}</Text>
        </HStack>
      </VStack>
    ),
    compactLeading: <Text modifiers={[font({ weight: 'heavy', size: 14 }), foregroundStyle(props.color)]}>{props.line}</Text>,
    compactTrailing: timer(14),
    minimal: <Image systemName="bus.fill" color={props.color} />,
    expandedLeading: (
      <VStack alignment="leading">
        <Text modifiers={[font({ weight: 'heavy', size: 18 }), foregroundStyle(props.color)]}>{props.line}</Text>
        <Text modifiers={[font({ size: 12 }), foregroundStyle('#FFFFFFCC'), lineLimit(1)]}>{props.status}</Text>
      </VStack>
    ),
    expandedTrailing: timer(24),
    expandedBottom: <Text modifiers={[font({ size: 13 }), foregroundStyle('#FFFFFFCC'), lineLimit(1)]}>{`${props.label} ${props.stop}`}</Text>,
  };
};

export default createLiveActivity('ArrivalActivity', ArrivalActivity);
