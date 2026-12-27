# 出包魔法師 3D・林間女巫小屋

這個資料夾是獨立的 Game Night 模組。玩法採用提供的繁體中文版照片與勘誤。插畫直接取自照片，保留部分邊框與印刷反光。僅供私人使用。公開部署會讓訪客取得遊戲使用的圖片。

## 林間聚會

- 場景沿用林間女巫小屋。窗外的杉木、蕨葉和月亮有各自的深度。爐火、燭光和月光照亮圓形胡桃木桌，桌面為黃銅鑲邊、深綠絨布與原版圖板。
- 每位玩家從大廳帶入自己的角色。可以選相同動物。坐在自己的位置看向桌面時，鏡頭會避開自己的頭。選「小屋」再拖曳就能從另一側看到自己。
- 施法成功時，角色抬起手掌，魔法石依原本的顏色消散。粒子跟隨目標的手掌和身體。「紀錄」中的「回放」只會重演已公開的成功法術，不會更動對局。新動作會中止回放。
- 在「聲音」中可揮手、切換遊戲音效、加入語音及個別靜音。加入後預設只聽。啟用麥克風後，按住 V 或畫面上的按鈕說話，放開就停止收音。離開或斷線會關閉語音。語音經伺服器即時轉送，不會寫進紀錄。
- 數字鍵 1 到 8 預選法術。B 切換俯視，G 揮手，T 開啟聲音，F 開啟選單，Esc 返回。選單可減少動態效果。大廳暫停動態或系統偏好減少動態時，開局就會套用。
- 房主可在開局前允許中途觀戰。觀戰者不能動作、收聽或查看任何人的石面與秘石。預設中途加入者只能等候。原有座位依房間身分重連。網站使用記憶體內的房間，重新部署不會保留當前對局。

## 開發與驗證

本次更新針對瀏覽器版。遊戲設定在 rooms/lantern-bay/bay/games/abraca-3d/table.json。從專案根目錄執行以下指令可重建新增的樹林、家具與帽子。角色直接讀取大廳共用的三組模型。保留原本 WebGL 材質與動作曲線，避免另一套動畫系統重複控制物件。骰子以伺服器點數為準。碰撞聲與法術風聲由瀏覽器即時合成。

    blender -b -t 4 -P games/abraca-3d/blender/lantern.py
    npm test -- abraca-3d

## 開局

- 單機版請下載 Abraca-Spellcraft.html，使用新版 Chrome、Edge、Firefox 或 Safari 開啟。預設你和兩位電腦對手入座。右上角選單可重開 2 到 5 人局。重新整理會清除進度。
- 連線版請保留此資料夾在 games/abraca-3d，於 Game Night 根目錄執行 npm ci、npm test 及 npm start。開啟 http://localhost:3000，建立房間，邀請朋友或加入電腦玩家。連線版需執行伺服器。只有房主能進入下一輪及重新開局。
- 連線時由伺服器保管牌堆和每位玩家的隱藏資訊。暫離玩家有 10 秒重連時間，之後電腦會代打，直到本人回來。單機版的遊戲狀態存放在自己裝置。
- 按對手名字或魔法石能看清楚他的咒語。點自己的名字可查看已收集的秘石。選咒語後按「施法」。拖動畫面環顧、滾輪縮放、按「入座」回正。「小屋」會收起操作介面，左右拖曳可繞桌，垂直拖曳可調整視角。按「回到座位」或 Esc 繼續遊戲。欣賞房間時對局仍在進行，輪到你時會自動回到座位。「圖板」列出場上已經施放及公開的所有咒語。無 WebGL 2 時會自動切換到簡易桌面。
- 官方規則中的年長者先手，預設讓房主擔任。也可在房間指定隨機先手。開局即發給每位玩家五顆朝外魔法石，三人局預先公開六顆，兩人局十二顆。回合由左手邊的玩家接續。

## 八種法術動畫

按上方「特效」即可試演。點選下方魔法石切換法術，或按「全部連播」。按「回到遊戲」或 Esc 離開。試演不讀取你的隱藏石頭，也不出牌或修改分數。連線對局仍會繼續，桌面有新動作時會自動結束試演。

在對局中，只有猜中才會觸發施法動畫。魔法石升起、顯示圖案、化為微光，然後在圖板上重新出現。按「略過」或 Esc 可提前完成。選單可以關閉或重新開啟動畫。若裝置偏好減少動態效果，預設關閉自動播放。特效需要 WebGL 2。

| 編號與法術 | 動畫與目標 |
| --- | --- |
| 1 古代巨龍 | 緋紅龍翼張開，火焰撲向所有對手 |
| 2 黑暗幽靈 | 紫色幽火從對手回流到施法者身邊 |
| 3 甜蜜的夢 | 粉紅獨角獸與星光環繞施法者 |
| 4 貓頭鷹 | 琥珀色羽毛從秘石飛向施法者，接著才顯示挑選畫面 |
| 5 閃電暴風雨 | 金色閃電擊中左右鄰座，雙人局僅命中一次 |
| 6 暴風雪 | 冰藍色雪晶飛向左手邊，在目標周圍落下 |
| 7 火球 | 橙色火球飛向右手邊，爆出一圈餘燼 |
| 8 魔法藥水 | 翡翠綠藥瓶冒泡，綠光環繞施法者 |

## 連接角色

連線版會依玩家 ID 帶入大廳選擇的狐狸、貓頭鷹或浣熊。沒有角色模型時，法術會以各玩家的魔法石列為中心。可在取得客戶端實例後呼叫下列介面。以玩家 ID 綁定，座位旋轉時仍指向同一人。手、胸、頭、腳都可直接傳入 Three.js 的骨骼或 Object3D。每幀先更新動作再讀取世界座標。

    const remove = client.bindCharacter(pid, {
      root: model,
      hand: model.getObjectByName("RightHand"),
      chest: model.getObjectByName("Chest"),
      head: model.getObjectByName("Head"),
      feet: model.getObjectByName("Feet"),
      radius: 0.68, offset: 0.88, baseY: 0,
      tick: dt => mixer.update(dt)
    })

模型採 Y 軸向上、面向本地 +Z。預設原點在桌面高度，沿座位徑向向外移動 offset。radius 控制粒子環的半徑，baseY 可依角色原點調整。若角色已由其他場景管理，可傳入 mount 為 false 並保留定位節點。卸下時呼叫 remove()。模型與材質由提供模型的程式管理。

## 更新

- game.js 負責 Game Night 自動註冊，engine.js 是共用規則與電腦玩家。public/client.js 和 public/style.css 處理繁中介面。public/room.js 載入 Blender 模型、場景貼圖和光影。Three.js r168 的授權在 public/THREE-LICENSE.txt。
- 在專案根目錄執行 npm test -- abraca-3d 可單獨測試。重建離線版時，先於開發環境安裝 esbuild 0.25.5，再執行 node games/abraca-3d/build.cjs Abraca-Spellcraft.html。執行連線版不需要 esbuild。
- Blender 4.3.2 的重建程式位於 blender/。在本模組目錄下依序執行以下指令。輸出工作檔預設存到 /tmp。投影原圖只在私人工作檔中，並未放到公開資源目錄。

    blender -b -P blender/workshop.py -- pieces
    blender -b -P blender/cottage.py
    blender -b -P blender/print.py -- /absolute/path/to/projections
    blender -b -P blender/showcase.py
    blender -b -P blender/spellcraft.py

## 工作室檔案

- Blender/Spellcraft.blend 收錄八種法陣、徽記與動畫曲線。時間軸每段 72 格，共 576 格。建議從第 36 格開始檢視，按空白鍵播放。blender/spellcraft.py 會重建模型及動畫，並匯出 public/seals.bin。遊戲在 2.64 秒內播放一段動作。即時溶解、粒子與光帶由 public/spellcraft.js 繪製，public/spell-rig.mjs 負責定位和選擇目標。

- Blender/WitchCottage.blend 是完整的三人桌展示場景。開啟後按 F12 即可渲染。展示桌排列了八種圖案，實際遊戲會洗牌。
- Blender/Cottage.blend 保存木造房間、窗框、燈盞、乾燥花草、壁爐和藥櫃。房間採用立體模型。舊版林景貼圖保留作反射及載入失敗時的備援，爐火和藥罐等細節採用貼圖搭配浮雕網格。這兩張場景貼圖由 AI 生成。
- Blender/SpellTable.blend 保存桌子和遊戲配件，Blender/SpellPrints.blend 保存照片與 UV 投影。投影來源在 Blender/projections/。遊戲使用 kit.bin 和 cottage.bin，桌面木紋與絨布質感由瀏覽器繪製。
- Game-Night/ 是只安裝本遊戲的獨立測試環境。整合至已有的 Game Night 專案時，僅需更換 games/abraca-3d 資料夾。請先備份舊版。
- Screenshots/ 收錄八種法術在試演模式中的畫面。預覽影片取自同一個特效系統，隱藏操作介面並加上繁中法術名稱。低效能裝置上的陰影與反光會較簡化。
