// US 3.0 Standard draft sheet (server/sheets/2-0.pdf, 31 Dec 2026).
// Technical Information List V1, sections 1, 3, 4, 5, 8, 9 and 10.
// Family process context only, pages 1, 4–6 of the US process guide:
// https://www.pvcirconomy.com/documents/PV-Circulator-Process-en-US.pdf
// Amber examples describe proposed site records. No setpoints or installation authority.
function chapter(number,title,entries){
  const code=String(number).padStart(2,'0')
  return {title,topics:entries.map(([heading,body,assumption],index)=>({
    id:'SITE '+code+'.'+(index+1),title:heading,body,assumption,status:'Planning'
  }))}
}

export const siteChapters=[
  chapter(1,'Define the receiving site',[
    ['Identify the line',
      'Match the equipment ID and model to the project drawing. The US 3.0 Standard sheet dated 31 Dec 2026 is preliminary. This guide supports site review only.',
      'Start the survey with site, building, bay, equipment ID, drawing number, revision, date and survey lead. Keep unresolved fields open.'],
    ['Agree on supply boundaries',
      'The six base stations are infeed, measurement, frame removal, two milling stages and glass outfeed. Junction box removal happens upstream. The base layout excludes PLUS.',
      'On the site plan distinguish supplied equipment, existing site systems and proposed additions. Assign an owner to each interface.'],
    ['Resolve conflicting references',
      'The US process brochure covers several product families. Its Basic dimensions and utility figures differ from the 3.0 Standard design sheet. Obtain the equipment-specific release.',
      'Example · A drawing marked Basic enters the review log as a reference. Record the missing Standard revision and the person requesting it.']
  ]),
  chapter(2,'Survey the available space',[
    ['Measure the usable bay',
      'Record surveyed internal dimensions and elevations. Locate columns, walls, doors, pits, overhead services and fixed equipment relative to one identifiable reference point.',
      'Pair each plan mark with a photo ID, date and unit. Distinguish surveyed measurements from dimensions copied from old plans.'],
    ['Compare the planning envelope',
      'The preliminary equipment outline is 17.2 × 3.69 m, about 63.5 m². Adding 1.5 m on each side gives 20.2 × 6.69 m. This is a planning estimate. Approved clearances remain open.',
      'Example · A 20 m clear bay falls 0.2 m short of that length estimate before staging. Flag the conflict for layout review.'],
    ['Check the auxiliary layout',
      'The estimate carries over the 2.2 filter, collector and bag stand arrangement. Confirm final placement, access doors, overhead space and component removal paths on the revised plan.',
      'Overlay service access and container changes on the equipment outline. Mark any overlap with a wall, aisle or adjacent machine.']
  ]),
  chapter(3,'Plan receipt and internal movement',[
    ['Review the delivery route',
      'Obtain the packing list, package dimensions, masses and approved handling information. Compare the route from the delivery point to the bay with the largest relevant package.',
      'Use one row per constraint with route segment, surveyed opening, package reference, reviewer and remaining question.'],
    ['Separate operating flows',
      'Map incoming pallets, upstream preparation, empty pallet returns, output collection and dispatch. The planning envelope alone does not account for traffic or storage.',
      'Draw pedestrian paths and vehicle movements on separate layers. Submit intersections and turning areas to the site traffic reviewer.'],
    ['Rehearse a busy period on paper',
      'Review the plan for simultaneous receiving, glass collection and removal of filled containers. Include access for inspection and servicing in the same drawing review.',
      'Example · An incoming pallet and an outgoing glass carrier share one doorway. Ask logistics to document the agreed route or schedule.']
  ]),
  chapter(4,'Confirm the floor and building interfaces',[
    ['Collect supplier load data',
      'The preliminary footprint cannot establish floor capacity. Request the final support locations, reactions, equipment masses, anchor requirements and relevant dynamic loads.',
      'Track each support by drawing reference. If the supplier changes a support location, return the affected review to the site engineer.'],
    ['Match the existing structure',
      'Give the structural reviewer the surveyed slab, joint and trench locations, available construction records and known embedded services. Site-specific foundation details remain open.',
      'Example · One support coincides with an existing trench on the overlay. Attach the detail and record the authorized engineering decision.'],
    ['Document the decision',
      'Obtain the reviewed foundation drawing and record of required building work. Link survey evidence and any completion inspection to the exact equipment layout revision.',
      'Use separate fields for design approval, completed work and inspection evidence. A design approval alone leaves field completion open.']
  ]),
  chapter(5,'Reconcile electrical information',[
    ['Identify the preliminary supply',
      'The US draft lists a 380Y/220 V, three-phase, four-wire plus ground, 60 Hz main panel. These values are under review and cannot be used for installation or connection.',
      'Ask the electrical reviewer to compare the site supply record, supplier interface sheet and approved single-line diagram by revision.'],
    ['Account for auxiliary services',
      'The same draft identifies separate circuits for the IPC cabinet and dry cold-air unit. Confirm the final equipment list and terminal schedule. The Standard schematic is outstanding.',
      'Track the main panel and both auxiliary loads as separate entries with a source document, supplier contact and site reviewer.'],
    ['Distinguish the load quantities',
      'Preliminary connected load is 160 kVA and full-load current is 243.3 A. Installed kW and average operating kW are unconfirmed. These figures serve different purposes.',
      'Leave unverified kW values blank. Request the approved load schedule for design and a metered run record for consumption estimates.']
  ]),
  chapter(6,'Review air, cooling and service points',[
    ['Request the air schedule',
      'The 3.0 Standard air demand and connection position remain open. Request normal and peak flow, units, pressure basis, quality requirements and the tagged connection drawing.',
      'If a supplier table covers another configuration, retain it in the discrepancy log and leave the Standard utility entry unconfirmed.'],
    ['Clarify cooling needs',
      'Dry mechanical separation uses no process water. Auxiliary cooling is a separate question. Confirm the installed cooling package and any associated site services with the supplier.',
      'Ask the supplier to identify cooling equipment, utility owner, heat rejection data, service access and any drainage requirements.'],
    ['Match site and supplier drawings',
      'Request the power and air outlet drawing and piping and instrumentation diagram. Reconcile equipment tags, interface points and revisions with the site utility layout.',
      'Example · Two plans show different outlet positions. Record both coordinates against the survey reference point and request a resolved drawing.']
  ]),
  chapter(7,'Review dust collection and ventilation',[
    ['Trace the collection system',
      'Identify the collection points serving the two milling stages. Request the supplier drawing linking each point to its duct, collector, filter, discharge and receiving container.',
      'Use one drawing key per collection path. Mark which equipment the supplier provides and which interfaces the facility team owns.'],
    ['Review access and exposure evidence',
      'Have the site reviewers assess ventilation, collector location, container movement and service space. Earlier airborne and noise measurements describe other test conditions.',
      'List the measurements requested for this site with location, operating condition, method, reviewer and acceptance reference.'],
    ['Assemble commissioning records',
      'Request the installed equipment identifiers, filter schedule, signed extraction measurements and open findings. Match each result to its design basis and test date.',
      'Example · A report lacks a collector ID. Ask for traceable test evidence before treating the result as applicable to this installation.']
  ]),
  chapter(8,'Allocate material and collection areas',[
    ['Check incoming lot identification',
      'Plan separate receiving records for panel type, construction, damage and upstream preparation. The family guide separates intact glass-backsheet panels from PLUS routes.',
      'Reserve an exception entry for uncertain construction. Record the lot, photo reference and supplier decision against the approved feed list.'],
    ['Map each output destination',
      'Identify upstream boxes and cables, frames at 04, backsheet material at 05, cell fractions at 06 and glass at 07. Verify the installed collection points for EVA and copper ribbon.',
      'Give each output a destination and container ID. Keep mixed fractions distinct in the plan unless further separation is confirmed.'],
    ['Plan the receiving records',
      'A lot record connects incoming mass, collected fractions, remaining material and destination. Purity describes composition. Recovery measures the share of input mass recovered.',
      'Use container ID, tare, gross mass, lot, sample reference and recipient. Include separate rows for residues and rejected fractions.']
  ]),
  chapter(9,'Compile the site review file',[
    ['Match reports to this configuration',
      'Review the model, equipment ID, tested revision, issuing body and scope on each report. Earlier equipment assessments do not establish approval of this installation.',
      'Separate machine, control panel and site evidence. Record differences between the assessed equipment and the delivered configuration.'],
    ['Identify local review needs',
      'Ask the site team to identify applicable authorities, required submissions, inspections and outstanding findings. Record the responsible reviewer for each installation interface.',
      'Use a tracker with review subject, reference, responsible person, due date, status and evidence link. Record any conditions on approval.'],
    ['Check site-specific procedures',
      'Request the site risk review, applicable safeguard validation, authorized procedures, training scope and escalation contacts. Confirm that each document covers the installed revision.',
      'Example · A training roster names an older procedure. Refer the revision difference to the training lead and record the follow-up decision.']
  ]),
  chapter(10,'Report readiness and transfer records',[
    ['Prepare the readiness review',
      'Bring together the surveyed layout, access plan, structural review, utility schedules, extraction records and site approvals. Identify which records precede delivery and which require installation.',
      'Group the register by milestone. For each item show the expected evidence, current revision, reviewer and open dependencies.'],
    ['Track changes to closure',
      'For every discrepancy, state the conflicting references, impact, owner and requested resolution. Link the revised document and independent review to the original finding.',
      'Example · The collector moves after layout review. Reopen affected service space, duct routes and utility entries for coordinated review.'],
    ['Hand over the site file',
      'Keep the factory acceptance report, installation record, site acceptance test results and signed handover distinct. The post-handover stage requires both site acceptance and signed handover.',
      'Send the project lead one revision index and a list of unresolved items. Record receipt separately from formal acceptance.']
  ])
]
