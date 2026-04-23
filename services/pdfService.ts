import PDFDocument from 'pdfkit';
import { Lead, Payer } from '../lib/types';
import fs from 'fs';
import path from 'path';

export async function generatePayerReport(lead: Lead, matches: Payer[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const chunks: any[] = [];

    doc.on('data', chunk => chunks.push(chunk));
    doc.on('end', () => {
      console.log("[PDFService] Generation complete, concatenating chunks");
      resolve(Buffer.concat(chunks));
    });
    doc.on('error', (err) => {
      console.error("[PDFService] PDFKit Error:", err);
      reject(err);
    });

    try {
      // Header - Boxed Logo Style
      const logoX = 50;
      const logoY = 45;
      const logoSize = 24;
      
      doc.fontSize(logoSize).font('Helvetica-Bold');
      const crediWidth = doc.widthOfString('Credi');
      const fideWidth = doc.widthOfString('fide');
      
      // 1. Draw "Credi" in Ink color
      doc.fillColor('#11342f').text('Credi', logoX, logoY);
      
      // 2. Draw the "fide" box in Lime color
      const boxX = logoX + crediWidth + 2;
      const boxWidth = fideWidth + 12; // Extra padding for clarity
      const boxHeight = 30;
      doc.roundedRect(boxX, logoY - 5, boxWidth, boxHeight, 6).fill('#a1cd6e');
      
      // 3. Draw "fide" in White on top of the box
      // Reset font and color explicitly for the text on top
      doc.font('Helvetica-Bold').fontSize(logoSize).fillColor('#FFFFFF');
      doc.text('fide', boxX + 6, logoY);
      
      // 4. Draw the "." in Ink color after the box
      doc.fillColor('#11342f').text('.', boxX + boxWidth + 2, logoY);
      
      // Contact Info (Right side of header)
    doc.fontSize(8).font('Helvetica').fillColor('#5e7a75');
    doc.text('credifide.com', 400, logoY, { align: 'right' });
    doc.text('connect@credifide.com', 400, logoY + 10, { align: 'right' });
    doc.text('+1 (321) 524-0606', 400, logoY + 20, { align: 'right' });
    
    doc.moveDown(3);

    // Title
    doc.fontSize(28).fillColor('#11342f').font('Helvetica-Bold').text('Payer Match Strategy Report', 50, doc.y);
    doc.fontSize(10).font('Helvetica').fillColor('#5e7a75').text(`Generated on ${new Date().toLocaleDateString()} for ${lead.fullName}`);
    doc.moveDown(1.5);

    // Section: Practice Profile
    doc.fontSize(16).fillColor('#11342f').font('Helvetica-Bold').text('Practice Profile Details');
    doc.rect(50, doc.y + 5, 500, 1).fill('#f0f7e9');
    doc.moveDown(1);
    
    const col1 = 65;
    const col2 = 300;
    doc.fontSize(10).font('Helvetica-Bold').fillColor('#11342f');
    
    // Grid-like layout for details
    const renderRow = (label: string, value: string | number | boolean, y: number, col: number) => {
      doc.font('Helvetica-Bold').fillColor('#5e7a75').text(label, col, y);
      doc.font('Helvetica').fillColor('#11342f').text(String(value), col + 80, y);
    };

    let detailsY = doc.y;
    renderRow('Full Name:', lead.fullName, detailsY, col1);
    renderRow('Practice Type:', lead.practiceType, detailsY, col2);
    detailsY += 15;
    renderRow('Email:', lead.email, detailsY, col1);
    renderRow('Experience:', `${lead.yearsExperience} Years`, detailsY, col2);
    detailsY += 15;
    renderRow('Phone:', lead.phone, detailsY, col1);
    renderRow('Providers:', lead.providerCount, detailsY, col2);
    detailsY += 15;
    renderRow('Specialty:', lead.specialty, detailsY, col1);
    renderRow('Mo. Volume:', lead.monthlyPatientVolume, detailsY, col2);
    detailsY += 15;
    renderRow('Sub-Spec:', lead.subSpecialty || 'N/A', detailsY, col1);
    renderRow('Location:', `${lead.city}, ${lead.state}`, detailsY, col2);
    detailsY += 15;
    renderRow('ZIP Code:', lead.zip, detailsY, col1);
    renderRow('Target States:', lead.statesOperate, detailsY, col2);
    detailsY += 15;
    renderRow('Telehealth:', lead.telehealthServices ? 'Yes' : 'No', detailsY, col1);
    renderRow('Gov. Focus:', lead.medicareMedicaidPreference, detailsY, col2);
    
    if (lead.currentInsurance) {
      detailsY += 20;
      doc.font('Helvetica-Bold').fillColor('#5e7a75').text('Current Insurance:', col1, detailsY);
      doc.font('Helvetica').fillColor('#11342f').text(lead.currentInsurance, col1 + 100, detailsY);
    }
    
    if (lead.specificPayerPreferences) {
      detailsY += 20;
      doc.font('Helvetica-Bold').fillColor('#5e7a75').text('Payer Preferences:', col1, detailsY);
      doc.font('Helvetica').fillColor('#11342f').text(lead.specificPayerPreferences, col1 + 100, detailsY, { width: 350 });
      detailsY = doc.y;
    }

    doc.y = detailsY + 30;

    // Top Matches
    doc.fontSize(16).fillColor('#11342f').font('Helvetica-Bold').text('Top Recommended Insurance Payers');
    doc.rect(50, doc.y + 5, 500, 1).fill('#f0f7e9');
    doc.moveDown(1);

    matches.forEach((payer, index) => {
      const boxHeight = 110 + (payer.benefits?.length || 0) * 12;
      if (doc.y > 750 - boxHeight) doc.addPage();
      
      const currentY = doc.y;
      doc.rect(50, currentY, 500, boxHeight).fill('#FFFFFF');
      doc.rect(50, currentY, 4, boxHeight).fill('#a1cd6e'); // Border accent (Lime)
      
      doc.fillColor('#11342f').fontSize(12).font('Helvetica-Bold').text(`${index + 1}. ${payer.name}`, 70, currentY + 15);
      doc.fillColor('#a1cd6e').fontSize(11).text(`${payer.matchScore}% Match`, 440, currentY + 15);
      
      doc.fillColor('#11342f').fontSize(10).font('Helvetica-Bold').text('Strategy:', 70, currentY + 35);
      doc.fillColor('#5e7a75').fontSize(10).font('Helvetica').text(payer.reasoning, 70, currentY + 48, { width: 440 });
      
      // Benefits
      if (payer.benefits && payer.benefits.length > 0) {
        doc.fillColor('#11342f').fontSize(9).font('Helvetica-Bold').text('Key Benefits:', 70, doc.y + 10);
        payer.benefits.forEach(benefit => {
          doc.fillColor('#5e7a75').fontSize(9).font('Helvetica').text(`• ${benefit}`, 80, doc.y + 2);
        });
      }
      
      doc.moveDown(1.5);
    });

    // Strategy
    if (doc.y > 600) doc.addPage();
    doc.moveDown(2);
    doc.fontSize(16).fillColor('#11342f').font('Helvetica-Bold').text('Your Path to Enrollment');
    doc.rect(50, doc.y + 5, 500, 1).fill('#f0f7e9');
    doc.moveDown(1);
    
    doc.fontSize(10).font('Helvetica').fillColor('#11342f');
    doc.text('1. Secure CAQH login and begin data attestation.');
    doc.text('2. Review reimbursement rates for the states you selected: ' + lead.statesOperate);
    doc.text('3. Initiate contract negotiation for ' + matches[0].name + ' prioritizing high match points.');
    doc.text('4. Connect with Credifide for automated tracking and faster adjudication.');
    doc.moveDown(2);

    // CTA
    const ctaY = doc.y;
    doc.rect(50, ctaY, 500, 60).fill('#a1cd6e'); // Lime Accent
    doc.fillColor('#FFFFFF').fontSize(14).font('Helvetica-Bold').text('Book Your Credentialing Strategy Call', 65, ctaY + 15, { align: 'center' });
    doc.fontSize(10).font('Helvetica').text('Visit credifide.com/get-started to accelerate your practice revenue.', { align: 'center' });

    // Footer
    doc.fontSize(8).fillColor('#5e7a75').text('© 2026 Credifide Health Solutions. Confidentially generated for the recipient. All rights reserved.', 50, 780, { align: 'center' });

    doc.end();
    } catch (err) {
      console.error("[PDFService] Content generation failed:", err);
      reject(err);
    }
  });
}
