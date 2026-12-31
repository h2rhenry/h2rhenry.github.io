# District Zero — Phase 4.7 Technical Audit (`PHASE4_7_AUDIT.md`)

Tài liệu này ghi nhận kết quả kiểm tra mã nguồn trước khi sửa lỗi Phase 4.7 và triển khai Phase 5.

## 1. Mắc kẹt khi nhảy lên / đứng trên xe
- **Mô tả lỗi**: Người chơi nhảy lên nắp capo/nóc xe thường bị kẹt ở cạnh collider hoặc trượt/rung, không đứng ổn định trên bề mặt xe.
- **Nguyên nhân kỹ thuật**:
  - `VehicleController` và `VehicleAI` dùng một collider cuboid đơn khối cao `1.44m` (`halfExtents.y = 0.72`) mà không tách phần thân dưới/nắp capo với phần cabin/nóc, đồng thời dùng `setNextKinematicTranslation` mỗi frame.
  - `PlayerController` không nhận diện được đối tượng xe đang đứng phía dưới để cộng bù chuyển động ngang (platform delta) và giảm xung đột khi tiếp đất ở mép xe.
  - `PhysicsWorld.createCharacterController()` dùng `enableAutostep(0.32, 0.2, true)` nhưng chưa có debug wireframe cho collider xe / capsule player / trạng thái grounded.
- **File liên quan**: `src/game/Vehicles/VehicleController.js`, `src/game/Vehicles/VehicleAI.js`, `src/game/Player/PlayerController.js`, `src/game/Physics/PhysicsWorld.js`, `src/game/Physics/CollisionManager.js`, `src/game/UI/DebugOverlay.js`.
- **Giải pháp đề xuất**:
  - Tách cấu trúc va chạm xe thành collider **thân dưới (capo/cốp)** và **cabin (nóc xe)** với chiều cao hợp lý, không tạo khe hở chồng lấn.
  - Nhận diện xe đang ở dưới chân player bằng downward raycast trong `PlayerController`, áp dụng chuyển động của xe mượt mà (không teleport/khóa cứng) và cho phép nhảy tự do khỏi xe.
  - Bổ sung chế độ **Collision Debug** (tắt mặc định, bật bằng phím `B` hoặc debug toggle) hiển thị collider xe, capsule player, grounded state và bề mặt đang đứng.
- **Cách kiểm thử**: Bật Collision Debug (`B`), nhảy lên nắp capo, đi lên nóc xe, đi qua cạnh xe, nhảy xuống đất, kiểm tra khi xe đứng yên và đang chạy chậm.

## 2. Xe tông người chơi / NPC bị dừng hẳn
- **Mô tả lỗi**: Xe bị khựng hoặc đặt lại vận tốc (`speed *= -0.18`) khi chạm vào người chơi; NPC không có phản ứng va chạm/sát thương tách biệt theo vận tốc.
- **Nguyên nhân kỹ thuật**:
  - `VehicleController.update()` chỉ dùng 1 forward raycast và đảo vận tốc mỗi khi gặp vật cản; chưa tách riêng **Collision Detection**, **Impact Response**, **Damage Calculation** và **Character Reaction**.
  - Chưa có bộ xử lý va chạm `VehicleImpactSystem` theo tốc độ tương đối và cooldown miễn nhiễm sát thương lặp khi hai thực thể chỉ đang đứng sát nhau.
- **File liên quan**: `src/game/Vehicles/VehicleController.js`, `src/game/Vehicles/VehicleAI.js`, `src/game/Vehicles/VehicleManager.js`, `src/game/Combat/DamageManager.js`, `src/game/NPC/NPC.js`.
- **Giải pháp đề xuất**:
  - Tạo `VehicleImpactSystem` tách riêng phát hiện va chạm (theo khoảng cách/hướng mũi xe & tốc độ tối thiểu), phản hồi động lượng (giảm nhẹ tốc độ xe theo khối lượng gameplay, **không bao giờ đặt về 0** chỉ vì đụng player/NPC), tính sát thương có giới hạn (clamp) và đẩy nhân vật văng nhẹ ra ngoài biên xe (chống xuyên/kẹt).
  - Thêm per-target impact cooldown (`0.65s`) để không gây sát thương liên tục khi chỉ tiếp xúc.
- **Cách kiểm thử**: Cho xe chạy tốc độ trung bình tông vào player/NPC: xe tiếp tục lăn theo quán tính (chỉ chậm nhẹ), player/NPC nhận sát thương 1 lần và văng nhẹ ra ngoài không kẹt trong xe.

## 3. Mái hiên, ban công & cấu trúc kiến trúc bị xuyên qua
- **Mô tả lỗi**: Người chơi đi/nhảy xuyên qua mái hiên (`awning`), mái che trạm xăng, parapet và một số cấu trúc phụ.
- **Nguyên nhân kỹ thuật**:
  - Trong `src/game/World/CityBuilder.js`, `buildBuilding()` chỉ tạo `createFixedBox()` cho `mainMesh`. Các mesh kiến trúc `awning`, `parapet`, `crown`, `roof` (nhà kho/nhà dân) chỉ là visual mesh không có Rapier collider.
- **File liên quan**: `src/game/World/CityBuilder.js`.
- **Giải pháp đề xuất**:
  - Tạo collider riêng khớp kích thước 1:1 cho toàn bộ `awning`, `parapet`, `crown`, mái che/cột trạm xăng (`buildGasStation`), và các cấu trúc đứng/va chạm được.
  - Gắn `userData.colliderRole = 'architectural'` để phân biệt rõ visual mesh, collision mesh và interaction/trigger collider.
- **Cách kiểm thử**: Bật Collision Debug (`B`), nhảy hoặc đi dưới/trên mái hiên cửa hàng, kiểm tra va chạm cột và mái trạm xăng.

## 4. Xe nổ không gây sát thương xung quanh
- **Mô tả lỗi**: Khi máu xe về `0`, xe chỉ đổi màu đen và bốc khói, không phát vụ nổ hay gây sát thương cho Player/NPC/xe khác/vật thể xung quanh.
- **Nguyên nhân kỹ thuật**:
  - `VehicleDamage.applyDamage()` chưa phát sự kiện nổ và chưa kết nối vào `DamageManager` hoặc `DestructionManager`.
- **File liên quan**: `src/game/Vehicles/VehicleDamage.js`, `src/game/Vehicles/VehicleManager.js`, `src/game/Combat/DamageManager.js`, `src/game/Core/Config.js`.
- **Giải pháp đề xuất**:
  - Tạo `ExplosionManager.js` (sử dụng cờ `exploded` mỗi xe để chống kích hoạt lặp và ngăn vòng lặp dây chuyền vô hạn).
  - Áp dụng sát thương giảm theo khoảng cách (`falloff`) trong bán kính `10.5m` cho Player, NPC, xe khác (trễ nhẹ nếu kích hoạt dây chuyền) và vật thể phá hủy được (`DestructionManager`).
  - Bổ sung flash sphere, sóng xung kích, khói, âm thanh nổ (`AudioManager`), và camera shake nhẹ.
- **Cách kiểm thử**: Bắn hỏng 1 xe khi đứng gần (trong bán kính `10m`) và khi có NPC/xe/đèn đường gần đó.

## 5. Slot 3 Tay Không (Unarmed) chưa hoàn thiện UX/HUD
- **Mô tả lỗi**: Đã có `UnarmedController.js` nhưng HUD vẫn còn có thể hiển thị thông tin đạn của súng hoặc chưa cập nhật đầy đủ trạng thái tay không.
- **Nguyên nhân kỹ thuật**:
  - `HUD.js` cần xử lý rõ `id === 'unarmed'` (ẩn thông số đạn/chế độ bắn súng, hiện nhãn `TAY KHÔNG`).
  - `WeaponManager` cần bảo đảm chuyển qua lại `1` / `2` / `3` không để sót trạng thái ADS, crosshair, hoặc animation tay.
- **File liên quan**: `src/game/UI/HUD.js`, `src/game/Weapons/WeaponManager.js`, `src/game/Weapons/UnarmedController.js`.
- **Giải pháp đề xuất**:
  - Cập nhật `HUD.js` ẩn hiển thị đạn khi `unarmed`, hoàn thiện pose phòng thủ + đấm luân phiên + hồi phục (recovery) và phản hồi trúng đích.
- **Cách kiểm thử**: Chuyển liên tục giữa phím `1`, `2`, `3`, mở/tắt ADS rồi bấm `3`, đấm vào tường/NPC/vật thể phá hủy.

## 6. Bảo vệ NPC nhiệm vụ / Essential NPC
- **Mô tả lỗi**: Tất cả NPC đều có thể bị giết, bị xe tông chết, bị nổ chết, sau đó bị xóa khỏi bản đồ bởi corpse cleanup hoặc respawn trùng lặp.
- **Nguyên nhân kỹ thuật**:
  - `npcsConfig.json` không có trường phân loại (`category`, `isProtected`, `isQuestNPC`, `isEssential`, `canBeDamaged`, `canBeKilled`, `canRespawn`).
  - `DamageManager`, `NPC.takeDamage()`, `NPCManager` và `NPCRespawnManager` không kiểm tra chính sách bảo vệ trước khi trừ máu hoặc xóa NPC.
- **File liên quan**: `src/data/npcsConfig.json`, `src/game/NPC/NPC.js`, `src/game/NPC/NPCManager.js`, `src/game/NPC/NPCRespawnManager.js`, `src/game/Combat/DamageManager.js`.
- **Giải pháp đề xuất**:
  - Phân loại 4 nhóm NPC: `civilian`, `hostile`, `quest`, `essential`.
  - Chặn ngay trong `DamageManager` và `NPC.takeDamage()`: NPC `isProtected`/`isQuestNPC`/`isEssential` không bao giờ nhận sát thương gây chết, không chuyển `DEAD`, không bị xóa bởi cleanup và không respawn trùng.
- **Cách kiểm thử**: Bắn, đấm, tông xe hoặc cho xe nổ gần Quest NPC (`npc_citizen_2`, `npc_gas_1`) và xác nhận họ vẫn sống, vẫn nhận tương tác.

## 7. Đèn đường không thể bị phá hủy
- **Mô tả lỗi**: Đèn đường chỉ là `InstancedMesh` tĩnh không có máu/trạng thái hư hỏng; bắn vào đèn không gãy và nguồn sáng `PointLight` không tắt.
- **Nguyên nhân kỹ thuật**:
  - `CityBuilder.buildStreetLights()` gộp toàn bộ cột đèn vào 3 `InstancedMesh`, không có ID từng cột đèn, không có health/collider riêng nối với `StreetLightManager`.
- **File liên quan**: `src/game/World/CityBuilder.js`, `src/game/Environment/StreetLightManager.js`, `src/game/Weapons/ShootingSystem.js`, `src/game/Combat/CombatSystem.js`.
- **Giải pháp đề xuất**:
  - Tích hợp đèn đường vào hệ thống `DestructionManager` (`BreakableObject` loại `streetlight`): mỗi cột đèn là một nhóm riêng có `userData.breakableId`, máu riêng, hiệu ứng tia lửa/nghiêng gãy khi vỡ, đổi emissive material về `0`, báo `StreetLightManager.setLampDestroyed(id, true)` để tắt ngay `PointLight` tương ứng và hỗ trợ tự sửa chữa sau `180s` (cấu hình được).
- **Cách kiểm thử**: Bắn vào đèn đường vào ban đêm: thấy tia lửa, cột đèn nghiêng/tắt sáng ngay lập tức, nguồn sáng `PointLight` biến mất.
