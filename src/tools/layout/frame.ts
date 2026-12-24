// 배치 탭의 안쪽 화면 (C.978): 게임 CSS 를 게임과 같은 순서로 싣고 배치 화면을 띄운다. 편집본은 바깥 툴에서 받는다 — 여기서는 아무것도 저장하지 않는다.
import '../../ui/bha/design-system/tokens.css';
import '../../ui/bha/design-system/themes';
import '../../ui/bha/design-system/base.css';
import '../../ui/bha/components/components.css';
import '../../ui/bha/components/bha-v2.css';
import '../../ui/bha/components/v2-shared.css';
import '../../ui/bha/icons/icons.css';
import '../../ui/bha/screens/screens.css';
import '../../ui/bha/app.css';
import '../../ui/bha/expedition.css';
import '../../ui/bha/device.css';
import '../../ui/bha/glitch.css';
import '../../ui/bha/room.css';
import '../../ui/bha/spa.css';
import '../../ui/bha/market.css';
import '../../ui/bha/worldmap.css';
import '../../ui/bha/lcd.css';
import '../../ui/bha/screens-lcd.css';
import '../../ui/bha/shop.css';
import '../../ui/bha/tamago.css';
import '../../ui/bha/guide.css';
import '../../ui/bha/pixel-fx.css';
import '../../ui/bha/layout-tool.css';
import '../../ui/bha/v2/bha.css';
import '../../ui/bha/pixel-skin-keep.css';
import '../../ui/bha/pixel-skin-rings.css';
import '../../ui/bha/pixel-skin.css';
import { loadRigMotions } from '../../data/art/rig/pose';
import { mountLayoutTool } from '../../ui/bha/layoutTool';
import { mountSprite } from '../../ui/bha/sprite';
import { applySkin } from '../../ui/bha/theme';

applySkin();
mountSprite();
const tool = (parent as Window).bhaLayoutHost;
if (tool && parent !== window) {
  void loadRigMotions().catch(() => undefined).then(() => tool.ready(mountLayoutTool(document.body.appendChild(document.createElement('div')), tool.host)));
} else location.replace('./#layout');
