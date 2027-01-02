// Proposed customer records. Never pre-fill a measurement or acceptance result.
export const records={
  orientation:[
    ['Shift and lot record','Equipment ID / order','Shift, date and operator','Issued procedure / training record','Panel model, lot, construction and approved feed list','Input, held, completed and outstanding counts','Station, message, time and production impact','Collection lot IDs and output evidence','Unresolved items, receiving shift and time'],
    ['Interruption report','Equipment ID, station and operator','Event time, local time zone and lot','Exact message and last confirmed state','Affected panel IDs and material locations','Site procedure reference and responsible lead','Service case and communication record','Recovery verification reference','Release authority and time or open reason']
  ],
  maintenance:[
    ['Service work order','Equipment ID, station and work order','Reported symptom, date and impact','Competence, permit and procedure references','Component position, old part ID and revision','New part ID, revision, quantity and stock movement','Work performed and completion evidence','Verification result, outstanding items and owner','Separate return-to-service authorization reference'],
    ['Maintenance schedule','Equipment, station and component','Manufacturer document and revision','Authorized task and responsible service level','Interval basis and approved limit','Last reading and service date','Next due date or meter threshold','Required stock and availability','Review decision, reviewer and date']
  ],
  installation:[
    ['Receipt and module reconciliation','Equipment ID, delivery reference and date','Crate number and packing list revision','Module name, tag and drawing revision','Expected quantity and count received','Condition, shortage or discrepancy with photo ID','Disposition and responsible party','Retest or replacement evidence','Installation supervisor review and date'],
    ['Installation completion review','Equipment ID and location','Arrangement and foundation evidence','Mechanical interface record','Electrical and utility acceptance records','Extraction and cooling evidence','Safety validation and training references','Outstanding issues and responsible party','Authorization to proceed to commissioning reference']
  ],
  site:[
    ['Site survey record','Facility, survey date and drawing revision','Measured area and reference points','Receiving route and staging plan','Equipment supports, floor assessment and anchor schedule','Access, service and egress review','Output collection and storage areas','Outstanding constraints and resolution date','Responsible site engineer and review record'],
    ['Utility interface sheet','Facility, equipment ID and utility type','Interface tag and drawing revision','Required specification and source','Available site value, unit and evidence','Responsible contractor and supplier contact','Gap, action owner and due date','Measurement and inspection report','Review decision and date']
  ],
  handover:[
    ['Acceptance evidence register','Equipment ID, order and specification revision','FAT report, date and configuration','Installation record and commissioning release','SAT test plan, feed lot and dates','Stability, rate, quality and recovery results file','Training record and document transfer list','Open items and retest evidence','Signed handover record ID, parties and date'],
    ['Punch list and retest','Equipment ID, stage and item ID','Observation, photo ID and date','Acceptance criterion and document revision','Responsible party, priority and due date','Corrective action evidence','Retest method, date and result','Closure decision and signing authority','Final document revision and storage location']
  ]
}

function page(title,prefix,rows){
  return {title,topics:rows.map(([title,body,assumption],i)=>({id:prefix+'.'+(i+1),title,body,assumption,status:'Review'}))}
}
export const shiftGuide=[
  page('Before the shift · Confirm the work package','OP 01',[
    ['Match the equipment','Match the line tag to the order and site. Verify the revision of the issued operating procedure, trained-person roster, emergency arrangements and release record with the shift lead.','If the record refers to another site or machine, mark the shift record incomplete. Refer the mismatch to the supervisor.'],
    ['Check the lot identity','Compare the label, model and construction with the approved feed list. A transparent backsheet can resemble rear glass. A catalogue match alone cannot establish construction or acceptance.','Record model, batch, source of construction data and any damage. Keep an unverified lot outside the accepted count.'],
    ['Identify the process boundary','The six-station Standard line expects upstream junction box removal. Broken and glass-glass feed fall outside this route. Confirm the upstream record separately from the line log.','Use a separate upstream reference for cable and junction box mass. Never assign these to a station 03 on Standard.']
  ]),
  page('Interpret the operating record','OP 02',[
    ['Read the work status','Distinguish the displayed station state, transfer state and completed output. A station can finish processing while the next station is still occupied.','For panel P17, record S04 complete and S05 pending as one transfer in progress. Do not enter a finished panel.'],
    ['Compare records across stations','S02 verifies length and mass. Width and layer thickness are not measured by the Standard configuration. The two milling stages use cutting resistance to identify changes in material.','Match the S02 reference to both milling records. Refer ambiguous layer changes for qualified review. Do not infer a machine setting.'],
    ['Separate cycle time and throughput','In the showroom, Event log records station durations. Time between completed panels can include waiting. The first panel also includes travel through the line.','For a practice batch, record the first and last completion times separately. Use the agreed test plan for any contractual calculation.']
  ]),
  page('Reconcile material by lot','OP 03',[
    ['Set the weighing boundary','Identify whether incoming mass includes junction boxes and cables. Use matching boundaries for all reported outputs. Record tare and gross mass for each container.','For a lot weighed after preparation, show upstream material separately. Avoid adding it to line output without adding it to input.'],
    ['Keep fractions distinct','Track the aluminum frame, backsheet, cell-rich fines, encapsulant and copper-bearing fraction, glass and residuals. Actual collection points depend on the installed system.','Give every container a lot ID. Track a container shared across lots as a separate reconciliation issue.'],
    ['Explain differences','Reconcile net outputs, residuals, work in progress and material pending weighing. Mass recovery does not establish purity, saleability or compliance with an output specification.','Example · A 200 kg batch has 192 kg weighed output and 6 kg held. The 2 kg balance is unresolved until investigated.']
  ]),
  page('Shift closure and handoff','OP 04',[
    ['Resolve exceptions','Group outstanding issues by station and panel ID. Preserve the exact event, time and last confirmed condition. Never substitute a simulator result for a site record.','If two messages describe one incident, link them to one event ID and retain both timestamps.'],
    ['Close the production record','Record accepted feed, completed panels, held units, outgoing lot IDs, sampling records and collection weights. Reconcile units still inside the process boundary.','Example · Of 20 panels presented, 18 are complete, one is held and one is awaiting transfer. Only 18 are finished output.'],
    ['Transfer responsibility','Log pending service requests, material holds, release restrictions and required follow-up. Record the names of both shifts and the time of transfer.','Use separate references for shift handoff and machine release. An incoming shift acknowledgment cannot authorize a restart.']
  ])
]
export const acceptance=[
  page('Factory test record · FAT','FAT',[
    ['Establish the test basis','Identify the ordered version, approved feedstock and protocol revision. Compare the test equipment tags with the shipment list and note any later changes.','If a tested component changes before dispatch, request a documented impact review and any required retest.'],
    ['Reconcile test evidence','Index the recorded configuration, visual and safety checks, no-load and loaded results, separation evidence, abnormal event record, interface and logging review.','Record result, witness, test date and evidence ID per criterion. A document title alone is insufficient.'],
    ['Record the decision','Use the formal FAT decision and authorized signatures. Track open items, their owners, dates and any shipment conditions. FAT and site acceptance are separate records.','Example · A deferred issue remains open even when shipment is permitted. Preserve the decision and closure requirement together.']
  ]),
  page('On-site acceptance and transfer','SAT',[
    ['Check prerequisites','Link installation completion, approved commissioning records, site release, operator training and the agreed SAT protocol. Confirm the actual test period and feed lot.','A change to the intended test lot calls for a documented decision before using its results in acceptance.'],
    ['Review the results','Compare stability, throughput, mass recovery and output quality against the agreed criteria and FAT baseline. Document exclusions, interruptions and retests.','If an output sample lacks its lot ID, flag that comparison as unresolved and request traceable evidence.'],
    ['Confirm both milestones','A completed SAT and signed handover are both required. File the final certificate, authority records, document list and outstanding obligations with the equipment record.','An unsigned certificate remains pending. Escalate an inconsistent status to the project manager with the document references.']
  ])
]
