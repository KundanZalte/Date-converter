/**
 * Message contract used for all runtime messaging between the popup,
 * the background service worker, and the content script. Keeping this in
 * one place means every sender/receiver agrees on the same shape.
 */

export enum MessageAction {
  /** Popup -> content script: scan the page and convert every timestamp found. */
  CONVERT_PAGE = "CONVERT_PAGE",
  /** Popup -> content script: put the page back the way it was. */
  RESTORE_PAGE = "RESTORE_PAGE",
  /** Popup -> content script: turn the hover tooltip on/off. */
  TOGGLE_HOVER_MODE = "TOGGLE_HOVER_MODE",
  /** Popup -> content script: "what's the current state of this tab?" */
  GET_STATE = "GET_STATE",
  /** content script -> popup (reply to GET_STATE, or a spontaneous update). */
  STATE_UPDATED = "STATE_UPDATED",
}

export interface TogglePayload {
  enabled: boolean;
}

export interface TabState {
  isConverted: boolean;
  hoverModeEnabled: boolean;
  timestampsFound: number;
}

export interface Message<TPayload = unknown> {
  action: MessageAction;
  payload?: TPayload;
}

export type ConvertPageMessage = Message<undefined>;
export type RestorePageMessage = Message<undefined>;
export type ToggleHoverModeMessage = Message<TogglePayload>;
export type GetStateMessage = Message<undefined>;
export type StateUpdatedMessage = Message<TabState>;
