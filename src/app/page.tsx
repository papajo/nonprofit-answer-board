import "@openuidev/react-ui/styles/index.css";

import CloudChat from "@/components/cloud-chat";
import { isPublicDemo } from "@/lib/models";

export const dynamic = "force-dynamic";

export default function Page() {
  return <CloudChat publicDemo={isPublicDemo()} />;
}
