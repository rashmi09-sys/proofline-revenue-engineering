import Link from "next/link";
export default function NotFound() {
  return (
    <div className="py-16 text-center">
      <h1 className="text-[24px]">Nothing at this address</h1>
      <p className="mt-1 text-muted">The page may have moved. <Link href="/" className="text-accent-2 underline underline-offset-2">Back to the command center</Link></p>
    </div>
  );
}
