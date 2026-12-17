// Web'de widget yok, aynı arayüzü boş bir nesneyle karşılar
import type { StopWidgetProps } from './types';

const StopWidget = { updateSnapshot: (_p: StopWidgetProps) => {}, updateTimeline: (_e: { date: Date; props: StopWidgetProps }[]) => {}, reload: () => {} };
export default StopWidget;
