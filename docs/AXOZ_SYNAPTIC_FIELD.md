# Axoz Synaptic Field — مجال أكسوز العصبي

> Official component ID: `axoz-synaptic-field`  
> React export: `AxozSynapticField` (alias of `AxozNeuralComposerField`)  
> Source: `src/features/copilot/neural/`

## Overview / نبذة

**Axoz Synaptic Field** (**مجال أكسوز العصبي**) هو التأثير البصري العصبي الحي الذي يظهر فوق صناديق الإدخال والمحادثات في منصة **Axoz** (مثل مربع الرد في مركز خدمة العملاء ومساعد الأتمتة).  
يُستخدم هذا الاسم القياسي في جميع وحدات المنصة وتوثيقها وإعداداتها الرئيسية.

## Visual Behavior

- عند الخمول (`suppressed={false}`): تظهر عدسة زجاجية خفيفة وخطوط عصبية ونبضات ضوئية متكيفة تلقائياً مع الثيم النشط للمنصة (`--oc-*` themes).
- عند التركيز أو الكتابة (`suppressed={true}`): تتلاشى الطبقة بسلاسة ويتوقف الرسم مؤقتاً لتفادي تشتيت المستخدم.
- يحترم تلقائياً إعداد النظام `prefers-reduced-motion`.
- `pointer-events: none` بالكامل دون أي تأثير على التخطيط أو النقر.

## Integration / طريقة الربط

```tsx
import { AxozSynapticField } from '@/src/features/copilot/neural/AxozNeuralComposerField';

<div className="relative">
  <AxozSynapticField
    screenId="inbox"
    suppressed={isFocused || text.length > 0}
    hovered={isHovered}
    composerRef={composerRef}
  />
  <div ref={composerRef} className="relative z-10 rounded-2xl border p-3">
    {/* Composer input */}
  </div>
</div>
```

### Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `composerRef` | `RefObject<HTMLDivElement \| null>` | Yes | عنصر مربع الإدخال لمحاذاة الطبقة بدقة |
| `suppressed` | `boolean` | Yes | إيقاف وإخفاء التأثير مؤقتاً أثناء التركيز أو الكتابة |
| `hovered` | `boolean` | No | تخفيف لطيف للشفافية عند تمرير المؤشر |
| `screenId` | `string` | No | معرّف الشاشة (مثال: `inbox`, `copilot`, `automation`) لربطه بزر الإيقاف المخصص في الإعدادات |
| `enabled` | `boolean` | No | تحكم مباشر إضافي من المكون الأب |

## Global & Per-Screen Settings Hook / الربط مع الإعدادات الرئيسية

يُقرأ التحكم من المفتاح `axoz.motion.settings.v1` في `localStorage` (أو من `window.__AXOZ_MOTION_CONFIG__`) مع حدث DOM فوري باسم `axoz:motion-settings-changed`.

```ts
import {
  setGlobalSynapticFieldEnabled,
  setScreenSynapticFieldEnabled,
  readMotionSettings,
} from '@/src/features/copilot/neural/motionSettings';

// إيقاف الأنيميشن عن كل المشروع:
setGlobalSynapticFieldEnabled(false);

// إعادة تفعيلها مع إيقافها عن شاشة معينة فقط (مثل inbox):
setGlobalSynapticFieldEnabled(true);
setScreenSynapticFieldEnabled('inbox', false);
```

### Storage Schema (`axoz.motion.settings.v1`)

```json
{
  "enabled": true,
  "disabledScreens": ["inbox"]
}
```
