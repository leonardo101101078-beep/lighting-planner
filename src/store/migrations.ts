// schemaVersion 遷移表 — 設計書 §3.8「schemaVersion + migrations.ts 遷移表，第一版就建」。
// 目前只有 v1，直接回傳；未來新增版本時在此串接 v1→v2→…→CURRENT_SCHEMA_VERSION 的升級函式鏈。
import type { Project } from '../domain/types'
import { CURRENT_SCHEMA_VERSION } from '../domain/types'

/**
 * 將任意來源（localStorage 槽位 / 匯入的 .json 專案檔）的原始資料，
 * 依 schemaVersion 升級為目前版本的 Project。壞資料 / 版本過新一律丟中文錯誤訊息。
 */
export function migrate(raw: any): Project {
  const version = raw?.schemaVersion

  if (typeof version !== 'number') {
    throw new Error('專案檔案損壞：缺少 schemaVersion 欄位')
  }

  if (version > CURRENT_SCHEMA_VERSION) {
    throw new Error('此專案檔案版本較新，請更新工具後再開啟')
  }

  // v1：目前唯一版本，不需轉換。之後新增版本時於此逐版升級（v1 → v2 → …）。
  return raw as Project
}
