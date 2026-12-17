import { Box, Column, Image, Row, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, fillMaxWidth, height, openURL, padding, paddingAll, size, width } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';

import type { StopWidgetProps } from './types';

// Favori durağın yaklaşan otobüsleri: lacivert kart, kırmızı ikonlu başlık, hat rengiyle dolu rozetler ve büyük süre.
// Android'de süreler uygulamanın son güncellemesindeki haliyle gösterilir.
// Glance'te weight yok: süreyi sağa yaslamak için satır bir Box içinde ikinci katman olarak çizilir.
const StopWidget = (props: StopWidgetProps) => {
  'widget';
  const rows = props.rows.slice(0, 4);
  const unit = props.unit ?? 'dk';
  return (
    <Column modifiers={[fillMaxSize(), background('#101C3A'), cornerRadius(24), paddingAll(12), openURL(`acikdurak://stop/${props.code}`)]}>
      <Row modifiers={[fillMaxWidth(), padding(2, 0, 2, 6)]} verticalAlignment="center">
        <Box modifiers={[size(30, 30), background('#E3141E'), cornerRadius(9)]} contentAlignment="center">
          {props.icon ? <Image source={{ uri: props.icon }} tint="#FFFFFF" contentScale="fit" modifiers={[size(18, 18)]} /> : <Text color="#FFFFFF" style={{ fontSize: 14, fontWeight: 'bold' }}>A</Text>}
        </Box>
        <Column modifiers={[padding(8, 0, 0, 0)]}>
          <Text color="#FFFFFF" maxLines={1} style={{ fontSize: 15, fontWeight: 'bold' }}>
            {props.title}
          </Text>
          <Text color="#8C96B0" maxLines={1} style={{ fontSize: 10 }}>
            {props.updatedLabel}
          </Text>
        </Column>
      </Row>
      {rows.length ? (
        rows.map((r, i) => (
          <Box key={i} modifiers={[fillMaxWidth(), padding(0, 0, 0, 4)]}>
            <Box modifiers={[fillMaxWidth(), height(35), background(i === 0 ? '#1F2D55' : '#18254A'), cornerRadius(12)]} contentAlignment="centerStart">
              <Row modifiers={[padding(7, 0, 64, 0)]} verticalAlignment="center">
                <Box modifiers={[width(54), background(r.color), cornerRadius(7), padding(0, 3, 0, 3)]} contentAlignment="center">
                  <Text color="#FFFFFF" maxLines={1} style={{ fontSize: 13, fontWeight: 'bold' }}>
                    {r.line}
                  </Text>
                </Box>
                <Text color="#C9D0E2" maxLines={1} modifiers={[padding(8, 0, 0, 0)]} style={{ fontSize: 12 }}>
                  {r.route}
                </Text>
              </Row>
            </Box>
            <Box modifiers={[fillMaxWidth(), height(35), padding(0, 0, 10, 0)]} contentAlignment="centerEnd">
              {r.min <= 0 ? (
                <Text color="#FFC83D" style={{ fontSize: 13, fontWeight: 'bold' }}>
                  {props.due ?? '•'}
                </Text>
              ) : (
                <Row verticalAlignment="bottom">
                  <Text color={i === 0 ? '#FFC83D' : '#FFFFFF'} style={{ fontSize: 20, fontWeight: 'bold' }}>
                    {String(r.min)}
                  </Text>
                  <Text color={i === 0 ? '#FFC83D' : '#8C96B0'} modifiers={[padding(2, 0, 0, 3)]} style={{ fontSize: 11, fontWeight: 'bold' }}>
                    {unit}
                  </Text>
                </Row>
              )}
            </Box>
          </Box>
        ))
      ) : (
        <Box modifiers={[fillMaxWidth(), background('#18254A'), cornerRadius(12), paddingAll(12)]}>
          <Text color="#C9D0E2" style={{ fontSize: 12 }}>
            {props.empty}
          </Text>
        </Box>
      )}
    </Column>
  );
};

export default createWidget('StopWidget', StopWidget);
