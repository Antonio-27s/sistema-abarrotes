import { PrintableReceipt } from '../../../../../modules/sales/printable-receipt';
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PrintableReceipt id={id} />;
}
