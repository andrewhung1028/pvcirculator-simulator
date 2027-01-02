// Installation management only. Sources: Technical Information List V1 (references below)
// and the 31 Dec 2026 US 3.0 Standard configuration sheet, server/sheets/2-0.pdf.
// Each third field is a proposed review method or example, never an approved site condition.
function chapter(number,title,rows){
  const code=String(number).padStart(2,'0')
  return {title:code+'   '+title,topics:rows.map(([heading,body,assumption],i)=>({
    id:'INS '+code+'.'+(i+1),title:heading,body,assumption,status:'Installation review'
  }))}
}

export const installChapters=[
  // V1 1.1–1.4, 10.1, 10.7
  chapter(1,'Agree on the installation scope',[
    ['Identify the line',
      'Match the order, installation address, equipment ID and configuration to the supplier’s release. Record the site representative and the person authorized to accept changes.',
      'If the site is still undecided, keep the location open. A country or order reference cannot establish the installation address.'],
    ['Define the limits of supply',
      'Standard accepts only intact glass-backsheet panels with junction boxes removed upstream. Confirm who provides this preparation and who receives each output, including glass at station 07.',
      'Give the supplier and site team a shared boundary list with one owner on each side of every transfer.'],
    ['Allocate the work',
      'Read the accepted quotation for installation attendance, freight, unloading, site works, utilities and commissioning. Record responsibility for each item and cite the relevant document.',
      'Use four columns for supplier work, site work, separately purchased services and unresolved scope. Refer gaps to the project manager.'],
    ['Set the review sequence',
      'Separate factory acceptance, receipt, site installation, commissioning and site acceptance. For each stage, record who provides the evidence and who can authorize the next activity.',
      'Schedule a document review before shipment and a site review before installer attendance. Confirm both dates with the parties.']
  ]),
  // V1 3.1–3.5, 9.1–9.4
  chapter(2,'Control the drawings and approvals',[
    ['Establish the drawing register',
      'List each general arrangement, foundation plan, utility drawing, electrical schematic and piping and instrumentation diagram. Record equipment ID, issuer, revision, issue date and approval status.',
      'Keep a separate reference set for planning sketches. Identify the exact revision issued for installation in every work package.'],
    ['Resolve missing information',
      'V1 lists the piping and instrumentation diagram and electrical schematics as pending. Obtain drawings for the supplied line and the power and air outlet locations from the supplier.',
      'Flag each affected work package as awaiting drawings. An earlier-model drawing can help identify questions but cannot close the request.'],
    ['Check report coverage',
      'For each evaluation, compare the tested model, panel ID, scope and revision with this equipment. Earlier SGS assessments do not establish acceptance of the supplied 3.0 Standard line.',
      'Maintain separate entries for the electrical panel, machinery and site inspection. Ask the local reviewer which evidence applies.'],
    ['Handle a design change',
      'When a revision arrives, identify affected stations, dimensions, service interfaces and prior inspection records. Record the reviewer’s decision on which checks must be repeated.',
      'Example · A moved collector affects the access drawing and duct interface. Mark both records for review before closing the change.']
  ]),
  // V1 3.4–3.6, 8.7 and US configuration sheet
  chapter(3,'Document site readiness',[
    ['Review the space allowance',
      'The US planning sheet shows a 17.2 × 3.69 m footprint and a 20.200 × 6.690 m envelope with 1.5 m on each side. These provisional dimensions require an approved site layout.',
      'Overlay the planned envelope on the latest building survey. Highlight columns, doors and service areas that intersect the proposed space.'],
    ['Obtain the floor review',
      'Request the supplier’s support reactions and foundation requirements. Ask the qualified site engineer to document floor suitability, support locations and approval of the anchorage design.',
      'List every support location against a signed drawing reference. Keep missing load or anchor data open for engineering review.'],
    ['Map access routes',
      'Identify receiving space, panel staging, glass collection, service access and material removal on the site plan. Have the site team review access for both people and equipment.',
      'Trace the largest package and the planned service removal route separately. Record any doorway or overhead restriction for review.'],
    ['Record the site decision',
      'Collect the survey, civil review and annotated layout with the site representative’s findings. Record each outstanding prerequisite, its owner and its effect on the proposed installation date.',
      'Use a distinct site readiness record signed by the designated reviewer. Record any restricted area by location and affected station.']
  ]),
  // V1 4.1–4.5, 9.2, 9.4 and US configuration sheet
  chapter(4,'Reconcile the utility schedules',[
    ['Identify electrical consumers',
      'The preliminary US sheet identifies the main panel, industrial computer cabinet and dry cold-air unit separately. Request the final nameplate schedule and signed interface drawing for each.',
      'Record supply ID, equipment tag, drawing revision, site reviewer and acceptance evidence in separate rows for all three consumers.'],
    ['Separate load quantities',
      'Connected load, full-load current, installed power and average operating power describe different quantities. The preliminary sheet leaves installed and average kW unresolved.',
      'Ask the electrical reviewer to reconcile final ratings against the site supply. Keep unknown kW values blank until verified.'],
    ['Obtain the air specification',
      'Request the air outlet location, connection reference, required quality, pressure and normal and peak flow for this equipment. Route discrepancies to the supplier and the site utility lead.',
      'Log design demand and site evidence side by side with units and test conditions. Avoid transferring values from the earlier Basic table.'],
    ['Identify cooling services',
      'Dry mechanical separation describes the process. Cooling equipment still has its own service requirements. Confirm the installed cooling package and supported stations against the supplied equipment list.',
      'Give each cooling unit a separate record with its equipment tag, supplier document and installer verification reference.']
  ]),
  // V1 1.2–1.3, 7.3, 10.1 and 10.7
  chapter(5,'Receive the shipment',[
    ['Prepare the receiving list',
      'Reconcile the shipping notice and packing list with the purchase scope. Identify the package number, destination, expected contents and responsible receiver before recording receipt.',
      'Use a separate line for each split shipment. Link later packages to the original delivery reference to prevent duplicate receipt.'],
    ['Capture arrival condition',
      'Record the delivery date, package marks, seal condition and visible damage. Attach the carrier’s delivery record and dated photographs to any discrepancy.',
      'Example · A crate label is unreadable. Give the crate a temporary receipt reference and ask the supplier to confirm its identity.'],
    ['Reconcile components',
      'Match station assemblies, auxiliary equipment, separately shipped accessories and spare parts to their packing references. Compare actual quantities and identifiers with expected values.',
      'Use separate counts for missing, damaged and unidentified items. Obtain written disposition before marking a discrepancy resolved.'],
    ['Transfer custody',
      'Record the storage location, assigned custodian and supplier preservation instructions for each package awaiting installation. Identify any item that needs a condition review before release.',
      'When responsibility changes, record who received each item, where it is held and the date. Keep the installation decision separate.']
  ]),
  // V1 3.1, 3.4–3.6, 10.1
  chapter(6,'Verify the installed arrangement',[
    ['Request the placement survey',
      'Obtain the qualified installer’s as-built survey. Match station IDs, orientation, reference points and measured positions to the approved arrangement and its stated tolerances.',
      'Use a comparison table with drawing value, reported measurement, unit, tolerance reference and inspector decision for each location.'],
    ['Review support records',
      'Collect the installation contractor’s support, anchorage and alignment inspection records. Reconcile each location with the foundation plan and the approved installation procedure.',
      'Index reports and photos by support reference. A photo without the relevant inspection result leaves the check open.'],
    ['Confirm service space',
      'Review door access, service removal space, collection routes and pedestrian access against the final survey. Identify obstructions introduced by site services or auxiliary equipment.',
      'Example · A site conduit crosses a planned service area. Refer the location and drawing to the responsible designer for disposition.'],
    ['Preserve actual conditions',
      'Have the installer mark deviations on the field copy. Obtain a controlled as-built issue showing approved changes, the responsible reviewer and the superseded drawing revision.',
      'Maintain a list of field changes still awaiting a revised drawing. Cross-reference each one to the affected inspection report.']
  ]),
  // V1 1.1–1.4, 3.1 and US configuration sheet
  chapter(7,'Trace the six station interfaces',[
    ['01 to 02 · Infeed and measurement',
      'Trace the shared pickup and feed from 01 to 02. Station 02 weighs the panel and checks length. Match these two measurement records and station labels to the approved Standard arrangement.',
      'Attach the upstream preparation agreement to station 01. Identify the site owner responsible for panels arriving without junction boxes.'],
    ['02 to 04 · Frame removal',
      'The Standard sequence goes directly from measurement to frame removal. Station 03 is absent. Identify the separate frame collection point and the panel route to the first milling stage.',
      'If a generic drawing includes station 03, request the corrected Standard sheet. Record the frame collection point on the site plan.'],
    ['04 to 05 to 06 · Milling',
      'Trace frame removal to backsheet milling and cell layer milling. Standard uses cutting resistance to judge depth. The thresholds remain uncalibrated. Request site validation records for both mills.',
      'Record each mill’s station number, material fraction, collector tag and installer report together to prevent swapped records.'],
    ['06 to 07 · Glass handoff',
      'Locate the glass outfeed on the as-built plan. Check the planned S07 camera against the installed equipment list. Record the collection area and the party responsible for downstream transfer.',
      'Map glass collection separately from frame and milling residues. Record where custody changes and who accepts the output.']
  ]),
  // V1 1.2, 5.2, 8.4–8.7
  chapter(8,'Check extraction and material collection',[
    ['Identify the supplied auxiliaries',
      'The preliminary US drawing uses a previous filter, dust collector and bag stand layout. Confirm the actual equipment tags, configuration and locations against the final supplier release.',
      'Add each auxiliary to the as-built drawing register with a photo reference, service area and responsible installer.'],
    ['Review extraction evidence',
      'Ask the qualified reviewer for the installed extraction drawing, inspection records and required commissioning measurements. Match each branch to its station and specified acceptance criterion.',
      'List the measurement point, method, instrument reference and reviewer. Carry performance checks due during commissioning into the test plan.'],
    ['Identify material destinations',
      'Keep backsheet material, cell fractions, collected dust and other residues identifiable in the site plan. Obtain the site owner’s record of intended containers and downstream destinations.',
      'Give each collection point a unique reference. Mark unresolved destinations for review by the site environmental lead.'],
    ['Plan site monitoring',
      'Earlier noise and airborne measurements cover their original test conditions. Request a site plan defining operating conditions, locations and responsibility for any required measurements.',
      'Track proposed measurements separately from completed reports. Record the evidence due date and the reviewer for every open item.']
  ]),
  // V1 6.1, 6.5–6.7, 8.1–8.2, 8.7, 9.4
  chapter(9,'Review commissioning prerequisites',[
    ['Collect installation sign-offs',
      'Obtain qualified installers’ mechanical and utility completion reports. Confirm each identifies the equipment, procedure revision, inspection result, open conditions, signatory and date.',
      'Index reports by discipline. Refer inconsistent equipment tags or missing signatures to the originating installer for correction.'],
    ['Check the safety evidence plan',
      'Review the site risk register and approved procedures for isolation, guarding, interlocks and emergency stops. Identify which checks the responsible specialist requires before each test stage.',
      'Separate inspection results already available from validations planned during commissioning. Retain the reviewer’s written release decision.'],
    ['Confirm controls documentation',
      'Record the installed software revision, approved operating procedures and contact for controls support. V1 leaves behavior after power or network interruption unconfirmed.',
      'Request the supplier’s recovery procedure and verification record for both interruption types. Keep these items visible in the open list.'],
    ['Identify authorized participants',
      'Check the commissioning scope, named test lead, approved test plan, witness requirements and training records. Use the site’s authorization process for all physical work and testing.',
      'Record each participant’s assignment and authorization reference. Workspace access alone gives no authority to commission the equipment.']
  ]),
  // V1 8.1, 10.1 and 10.5
  chapter(10,'Resolve installation deficiencies',[
    ['Describe one finding per entry',
      'Identify the equipment, station, document revision and requirement. Record the observed difference, evidence, discovery date and effect on later work. Obtain the responsible reviewer’s classification.',
      'Example · INS-014 records a missing inspection result for the station 05 extraction branch. The branch is shown on the plan.'],
    ['Assign corrective action',
      'Name an owner and due date. Record the technical reviewer, agreed action, required verification and any restrictions imposed on subsequent work. Retain the original finding.',
      'Example · The extraction contractor locates the report and the site engineer checks the branch tag and drawing revision.'],
    ['Review the evidence',
      'Compare the submitted correction with the original requirement. Attach the inspection or retest result, date and reviewer decision. Keep the item open if the submitted record covers another station.',
      'Example · A report identifying station 06 cannot close INS-014. Request the station 05 record or a documented review of the identifier.'],
    ['Record the disposition',
      'Close the entry only with the authorized reviewer’s decision and supporting reference. Record any remaining restriction and the person responsible for confirming its removal.',
      'Example · Link the accepted station 05 report to INS-014 and the commissioning checklist. Preserve the initial discrepancy in the history.']
  ]),
  // V1 10.1–10.5 and the handover evidence checklist
  chapter(11,'Hand the file to commissioning',[
    ['Assemble the installation record',
      'Combine equipment identity, final drawings, receipt records, signed installation checks, utility evidence and open findings. Identify the revisions actually installed and the person maintaining the file.',
      'Use a dated index. For each entry show the document ID, revision, reviewer and location of the controlled copy.'],
    ['Record the release decision',
      'Ask the authorized parties to record installation completion, outstanding conditions and the exact work released for commissioning. This review guide cannot authorize testing or operation.',
      'Record the release date, scope and signatories separately from the planned commissioning date. Keep unsigned drafts clearly labeled.'],
    ['Prepare the site acceptance file',
      'Transfer the factory acceptance test report, agreed test criteria, training roster and remaining evidence requests to the commissioning lead. Record the approved feed list and planned site test period.',
      'Track stability, throughput, recovery, quality and training as separate evidence requirements. Leave results open until witnessed.'],
    ['Keep the project stage accurate',
      'Installation completion precedes site acceptance. My Overview moves to the post-handover stage only after the site acceptance test and signed handover are both confirmed.',
      'If a record is missing, send its reference to the project manager. Preserve the actual stage and keep the outstanding item assigned.']
  ])
]
