import "@openuidev/react-ui/styles/index.css";

import CloudChat from "@/components/cloud-chat";
import { isPublicDemo } from "@/lib/models";

export const dynamic = "force-dynamic";

export default function Page() {
  return (
    <>
      <CloudChat publicDemo={isPublicDemo()} />
      <a
        href="/board"
        style={{
          position: "fixed",
          top: 12,
          right: 12,
          zIndex: 50,
          backgroundColor: "#fafafa",
          color: "#1a1a1a",
          border: "1px solid #d4d4d4",
          borderRadius: 9999,
          padding: "6px 14px",
          fontSize: 14,
          fontWeight: 500,
          textDecoration: "none",
          boxShadow: "0 1px 4px rgba(0, 0, 0, 0.12)",
        }}
      >
        See a sample answer board →
      </a>
    </>
  );
}
