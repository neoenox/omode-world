/**
 * 出現演出から歩行操作への引き継ぎ。
 * React のエフェクトと rAF フレームの実行順に依存しないよう、
 * カメラを介さず最終姿勢をデータで受け渡す。
 */
export const playerHandoff = {
  pending: false,
  at: 0,
  x: 0,
  z: 0,
  yaw: 0,
  pitch: 0,
};

export function writePlayerHandoff(x: number, z: number, yaw: number, pitch: number): void {
  playerHandoff.pending = true;
  playerHandoff.at = performance.now();
  playerHandoff.x = x;
  playerHandoff.z = z;
  playerHandoff.yaw = yaw;
  playerHandoff.pitch = pitch;
}
