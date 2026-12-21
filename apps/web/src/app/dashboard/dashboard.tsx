"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Square,
  ClipboardList,
  FileText,
  BarChart3,
  Settings,
  Users,
  LogOut,
} from "lucide-react";

const quickLinks = [
  { href: "/", label: "POS", desc: "Take new orders", icon: Square },
  { href: "/orders", label: "Orders", desc: "Kitchen queue & status", icon: ClipboardList },
  { href: "/invoices", label: "Invoices", desc: "Billing & receipts", icon: FileText },
  { href: "/reports", label: "Reports", desc: "Sales analytics", icon: BarChart3 },
  { href: "/users", label: "Users", desc: "Manage staff accounts", icon: Users },
  { href: "/settings", label: "Settings", desc: "Store, tax & menu", icon: Settings },
];

export default function Dashboard({
  session,
}: {
  session: typeof authClient.$Infer.Session;
}) {
  const router = useRouter();

  const handleSignOut = async () => {
    await authClient.signOut({
      fetchOptions: {
        onSuccess: () => {
          toast.success("Signed out");
          router.push("/login");
        },
        onError: () => {
          toast.error("Failed to sign out");
        },
      },
    });
  };

  return (
    <div className="space-y-6">
      <Card className="bg-white">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base">{session.user.name}</CardTitle>
            <p className="text-xs text-neutral-500 mt-0.5">{session.user.email}</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => void handleSignOut()}>
            <LogOut className="size-4 mr-1.5" /> Sign Out
          </Button>
        </CardHeader>
      </Card>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {quickLinks.map(({ href, label, desc, icon: Icon }) => (
          <Link key={href} href={href as any}>
            <Card className="bg-white hover:border-amber-300 hover:shadow-sm transition-all h-full">
              <CardContent className="p-5 flex items-start gap-3">
                <div className="rounded-lg bg-amber-50 p-2.5 text-amber-800">
                  <Icon className="size-5" />
                </div>
                <div>
                  <div className="font-semibold text-neutral-900">{label}</div>
                  <p className="text-xs text-neutral-500 mt-0.5">{desc}</p>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
