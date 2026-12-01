import Link from "next/link";
export default function NotFound() {
  return <div className="py-16 text-center"><h1 className="text-[24px]">Nothing at this address</h1><p className="mt-1 text-muted">Back to <Link href="/" className="text-go underline underline-offset-2">mission control</Link>.</p></div>;
}
