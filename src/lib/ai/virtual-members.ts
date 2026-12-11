import type { CommunicationPeer } from "@/components/direct-conversation";

export function virtualMembers(member: Omit<CommunicationPeer, "userId">): CommunicationPeer[] {
  return (["pria", "wanita"] as const).map((gender) => ({
    ...member,
    kind: "ai",
    gender,
    userId: `ai:${member.clanId}:${gender}`,
    identity: `${member.clanName}${gender === "pria" ? 998 : 999}`,
  }));
}
