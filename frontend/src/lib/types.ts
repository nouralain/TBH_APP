// Shapes returned by the TBH API (see the backend README).

export type Lang = "en" | "ar";

export type Tokens = { accessToken: string; refreshToken: string };

export type PublicUser = { id: string; userName: string; username?: string };

export type Message = {
  _id: string;
  title: string;
  content: string;
  isAnonymous: boolean;
  isSentByMe: boolean;
  // null when the viewer is the receiver of an anonymous message
  sender: PublicUser | null;
  receiver: PublicUser | null;
  createdAt: string;
  updatedAt?: string;
};

export type MessagePage = { notes: Message[]; total: number; page: number; pages: number };

export type Profile = {
  _id: string;
  firstName: string;
  lastName: string;
  userName: string;
  username?: string;
  email: string;
  phone?: string;
  age?: number;
  gender?: number; // 0 = male, 1 = female
  provider: number; // 0 = email/password, 1 = Google
  allowAnonymousMessages?: boolean;
  blockedCount: number;
  createdAt: string;
};

export type PublicProfile = {
  id: string;
  userName: string;
  username: string;
  allowAnonymousMessages: boolean;
};

// mirrors MESSAGE_LIMITS in src/DB/model/message.model.js
export const LIMITS = { TITLE_MAX: 100, CONTENT_MAX: 1000, REPORT_REASON_MAX: 300, SEARCH_MAX: 100 };
