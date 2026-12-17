import { Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, fillMaxWidth, openURL, paddingAll, weight } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';

import type { StopWidgetProps } from './types';

// Favori durağın yaklaşan otobüsleri. Android'de süreler uygulamanın son güncellemesindeki haliyle gösterilir.
const StopWidget = (props: StopWidgetProps) => {
  'widget';
  const rows = props.rows.slice(0, 3);
  return (
    <Column modifiers={[fillMaxSize(), background('#FFFFFF'), cornerRadius(20), paddingAll(14), openURL(`acikdurak://stop/${props.code}`)]}>
      <Text color="#0F1524" maxLines={1} style={{ fontSize: 15, fontWeight: 'bold' }}>
        {props.title}
      </Text>
      <Spacer modifiers={[paddingAll(3)]} />
      {rows.length ? (
        rows.map((r, i) => (
          <Row key={i} modifiers={[fillMaxWidth(), paddingAll(3)]} verticalAlignment="center">
            <Text color={r.color} maxLines={1} style={{ fontSize: 14, fontWeight: 'bold' }}>
              {r.line}
            </Text>
            <Text color="#0F152499" maxLines={1} modifiers={[weight(1), paddingAll(4)]} style={{ fontSize: 12 }}>
              {r.route}
            </Text>
            <Text color="#0F1524" style={{ fontSize: 16, fontWeight: 'bold' }}>
              {r.min <= 0 ? '•' : `${r.min} dk`}
            </Text>
          </Row>
        ))
      ) : (
        <Text color="#0F152499" style={{ fontSize: 12 }}>
          {props.empty}
        </Text>
      )}
      <Spacer modifiers={[weight(1)]} />
      <Text color="#0F152499" style={{ fontSize: 10 }}>
        {props.updatedLabel}
      </Text>
    </Column>
  );
};

export default createWidget('StopWidget', StopWidget);
