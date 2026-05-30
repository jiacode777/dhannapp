import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { format } from 'date-fns';

const numberToWords = (num) => {
  const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  if ((num = num.toString()).length > 9) return 'overflow';
  let n = ('000000000' + num).substr(-9).match(/^(\d{2})(\d{2})(\d{2})(\d{1})(\d{2})$/);
  if (!n) return ''; 
  let str = '';
  str += (n[1] != 0) ? (a[Number(n[1])] || b[n[1][0]] + ' ' + a[n[1][1]]) + 'Crore ' : '';
  str += (n[2] != 0) ? (a[Number(n[2])] || b[n[2][0]] + ' ' + a[n[2][1]]) + 'Lakh ' : '';
  str += (n[3] != 0) ? (a[Number(n[3])] || b[n[3][0]] + ' ' + a[n[3][1]]) + 'Thousand ' : '';
  str += (n[4] != 0) ? (a[Number(n[4])] || b[n[4][0]] + ' ' + a[n[4][1]]) + 'Hundred ' : '';
  str += (n[5] != 0) ? ((str != '') ? 'and ' : '') + (a[Number(n[5])] || b[n[5][0]] + ' ' + a[n[5][1]]) : '';
  return str.trim() + ' only';
};

export const generateInvoicePDF = (invoice, sample, client, tests) => {
  try {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    
    // Outer Border
    doc.setDrawColor(0);
    doc.setLineWidth(0.5);
    doc.rect(10, 10, pageWidth - 20, 277);

    // Header
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('Invoice', pageWidth / 2, 20, { align: 'center' });
    
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text('Mob. No. 9935729791', pageWidth - 15, 20, { align: 'right' });

    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('Narain Innovations Pvt Ltd.', pageWidth / 2, 30, { align: 'center' });
    
    doc.setFontSize(11);
    doc.setFont('helvetica', 'normal');
    doc.text('326/163 BHS ALLAHAPUR', pageWidth / 2, 38, { align: 'center' });
    doc.text('PRAYAGRAJ.211006', pageWidth / 2, 45, { align: 'center' });
    
    doc.setFontSize(11);
    doc.text('CIN : U72100UP2024PTC202945', pageWidth / 2, 53, { align: 'center' });

    // Divider line
    doc.line(10, 58, pageWidth - 10, 58);

    // Invoice Meta
    doc.setFontSize(11);
    doc.text(`S.No. ${invoice.invoice_id.split('-')[1] || '01'}`, 15, 66);
    doc.text(`Date...${format(new Date(), "dd MMM'yy")}...`, pageWidth - 15, 66, { align: 'right' });

    // Recipient
    doc.text(`To :  ${client.name}`, 15, 76);
    doc.text(`PH: ${client.phone}`, pageWidth - 15, 76, { align: 'right' });
    doc.text(`Address:  ${client.company || 'N/A'}`, 15, 86);

    // Table
    const tableTop = 95;
    const tableData = tests.map((test, index) => {
      const amountStr = test.price.toFixed(2);
      const [rs, p] = amountStr.split('.');
      return [
        (index + 1).toString() + '.',
        test.name,
        '1',
        test.price.toString(),
        rs,
        p
      ];
    });

    autoTable(doc, {
      startY: tableTop,
      head: [['NO.', 'Particulars', 'Qty.', 'Rate', 'Amount', '']],
      body: tableData,
      theme: 'grid',
      styles: { 
        lineColor: [0, 0, 0], 
        lineWidth: 0.2, 
        textColor: [0, 0, 0],
        fontSize: 10,
        cellPadding: 3
      },
      headStyles: { 
        fillColor: [255, 255, 255], 
        textColor: [0, 0, 0],
        fontStyle: 'bold',
        halign: 'center'
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 15 },
        1: { halign: 'left' },
        2: { halign: 'center', cellWidth: 20 },
        3: { halign: 'center', cellWidth: 20 },
        4: { halign: 'right', cellWidth: 25 },
        5: { halign: 'center', cellWidth: 10 }
      },
      didDrawCell: (data) => {
        // Custom header for Amount Rs. P.
        if (data.section === 'head' && data.column.index === 4) {
          // This is a bit hacky to split the header cell visually
        }
      }
    });

    const tableEnd = doc.lastAutoTable.finalY;

    // Amount column header sub-labels (Rs. and P.)
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text('Rs.', pageWidth - 35, tableTop + 10);
    doc.text('P.', pageWidth - 17, tableTop + 10);

    // Total Row
    doc.line(10, tableEnd, pageWidth - 10, tableEnd);
    doc.text(invoice.total_amount.toString(), pageWidth - 35, tableEnd + 7);
    doc.line(10, tableEnd + 10, pageWidth - 10, tableEnd + 10);

    // Words
    doc.setFontSize(11);
    doc.setFont('helvetica', 'normal');
    const words = numberToWords(invoice.total_amount);
    doc.text(`In words... ${words}......`, 15, tableEnd + 20);
    
    // Dotted lines for words (visual)
    doc.text('..........................................................................', 15, tableEnd + 21);

    // Signature
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('Signature', pageWidth - 20, tableEnd + 50, { align: 'right' });

    const fileName = `Invoice_${invoice.invoice_id}_${client.name.replace(/\s+/g, '_')}.pdf`;
    doc.save(fileName);
  } catch (error) {
    console.error('Error generating invoice PDF:', error);
  }
};

export const generateReportPDF = (sample, client, tests) => {
  try {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();

    // Header
    doc.setFontSize(22);
    doc.setTextColor(15, 23, 42);
    doc.text('TEST REPORT', 14, 25);
    
    doc.setDrawColor(37, 99, 235);
    doc.setLineWidth(1);
    doc.line(14, 30, 60, 30);

    // Info Block
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Report Date: ${format(new Date(), 'PPPP')}`, 14, 40);
    doc.text(`Sample ID: ${sample.sample_id}`, 14, 45);

    // Client Details
    autoTable(doc, {
      startY: 55,
      body: [
        ['Client Name', client.name],
        ['Company', client.company || 'N/A'],
        ['Sample Name', sample.sample_name],
        ['Date Received', format(new Date(sample.created_at), 'dd/MM/yyyy')],
        ['Status', sample.status]
      ],
      theme: 'grid',
      styles: { fontSize: 10, cellPadding: 4 },
      columnStyles: { 0: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 40 } }
    });

    // Tests Done
    doc.setFontSize(14);
    doc.setFont(undefined, 'bold');
    doc.setTextColor(40);
    doc.text('Tests Conducted', 14, doc.lastAutoTable.finalY + 15);

    const testData = tests.map(test => [
      test.name,
      'Completed',
      'Within Standards' // Mock result for MVP
    ]);

    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 20,
      head: [['Test Name', 'Status', 'Result']],
      body: testData,
      headStyles: { fillColor: [37, 99, 235] },
    });

    // Signature Area
    const finalY = doc.lastAutoTable.finalY + 30;
    doc.setDrawColor(200);
    doc.line(140, finalY + 15, 190, finalY + 15);
    doc.setFontSize(10);
    doc.text('Authorized Signatory', 140, finalY + 22);

    const fileName = `Report_${sample.sample_id}.pdf`;
    doc.save(fileName);
  } catch (error) {
    console.error('Error generating report PDF:', error);
  }
};


