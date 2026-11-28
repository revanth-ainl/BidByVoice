import { AppShell } from "@/components/AppShell";
import { TopBarControls } from "@/components/TopBarControls";

export default function AppLayout({
	children,
}: Readonly<{ children: React.ReactNode }>) {
	return <AppShell topBarExtra={<TopBarControls />}>{children}</AppShell>;
}
