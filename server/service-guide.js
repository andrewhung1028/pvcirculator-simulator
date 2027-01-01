// Review practices based on Technical Information List V1 §7, the simulator's
// maintenance and risk guides and process descriptions. No machine settings.
// PM numbers organize this manual only. They are not equipment or alarm codes.
const item=(id,title,body,assumption)=>({id:'PM '+id,title,body,assumption,status:'Service review'})

export const serviceGuide=[
  {title:'PM 01 · Turn an observation into a service request',topics:[
    item('01.1','Identify the event',
      'Record the site, equipment ID, station, event time, message and lot. Check the Standard feed record for intact glass-backsheet panels with junction boxes removed upstream.',
      'Training case WO-24 · A strip of backsheet appears along one edge of panel P17. The operator records the image reference and lot.'),
    item('01.2','Choose the responsible person',
      'Trained operators log observations. Qualified maintenance personnel assess faults within their authorization. Refer major repairs and control changes to the manufacturer or authorized specialist.',
      'For WO-24, the quality lead checks affected output while maintenance reviews the station history. One coordinator tracks both decisions.'),
    item('01.3','Record the immediate disposition',
      'For an unsafe condition, follow the site emergency procedure. A service ticket never authorizes machine access. Keep the condition of the equipment separate from the status of the ticket.',
      'Example · Ticket acknowledged, equipment status pending site confirmation, affected lot awaiting quality review.')
  ]},
  {title:'PM 02 · Build a reliable maintenance history',topics:[
    item('02.1','Locate the installed item',
      'Use the site equipment register to identify the station, functional position, component reference and serial number. The position stays the same when a new part replaces the old one.',
      'A replacement at the same inspection position keeps the location record. Add the new serial number to a separate installation entry.'),
    item('02.2','Choose the correct usage basis',
      'The simulator tracks service category and usage separately. For the physical record, copy the approved unit, current counter value, reading time and source. Keep running hours and cycles distinct.',
      'A cycle counter rises from 1,200 to 1,380 over a shift. Record 180 cycles of use. No life limit follows from this example.'),
    item('02.3','Preserve replacement history',
      'After documented replacement, record the old serial number, final usage, reason, date, new serial number and starting reading. Retain the earlier history. Simulator trials do not add physical usage.',
      'If the line meter continues counting, store the installation reading as the baseline for the new component.')
  ]},
  {title:'PM 03 · S01 infeed and pallet lift',topics:[
    item('03.1','Classify a slow feed',
      'The simulator separates pallet loading, the first lift, repeat lifts and waiting for S02. Compare like events. A longer first panel cycle can include pallet handling time.',
      'Compare the second and third panels on two similar pallets. Record time waiting for S02 separately from lift travel.'),
    item('03.2','Compare the feed indications',
      'The model distinguishes top panel position, pusher clearance and the end of a stack. For a delayed handoff, record which indications were present, missing or inconsistent when the event occurred.',
      'A missing top panel reading and a positive stack count are separate findings. Ask maintenance to review the sequence before diagnosis.'),
    item('03.3','Describe a transfer discrepancy',
      'Compare the last S01 transfer with S02 receipt using the same panel ID. Preserve the reported lift position, pallet reference and feed event. Use only information available in approved records.',
      'If P17 has a transfer record but no receipt, open one handoff issue linked to both stations. Avoid duplicate downtime entries.')
  ]},
  {title:'PM 04 · S02 feed, weight and length',topics:[
    item('04.1','Separate identity and instrument errors',
      'Match the lot and feed sequence to the selected module, incoming weight and length check. Standard records weight and length only at S02. A unit mismatch can resemble an instrument problem.',
      'If the supplier lists length in meters and the station uses millimeters, preserve both original values and document the conversion.'),
    item('04.2','Identify the affected measurement',
      'Use the W0 field for incoming mass in the model. Keep measured length separate from recipe length. Identify the missing or unusual value, unit, time, panel and last comparable result.',
      'P16 has both readings. P17 has a measured length but lacks W0. Include both records for the weighing review.'),
    item('04.3','Check calibration evidence',
      'Request the approved measurement procedure, instrument identity, current calibration record and acceptance criteria. Record any gap before using the data to evaluate product quality.',
      'If a certificate identifies a different serial number, request the matching record and mark the affected results as awaiting review.')
  ]},
  {title:'PM 05 · S04 frame separation and collection',topics:[
    item('05.1','Describe the last completed stage',
      'Use the simulated sequence to distinguish arrival, centering, support, separation and discharge. For a reported stop, copy the last confirmed stage and any pressure or position message shown.',
      'If the display reports a support fault, retain its exact wording and time. Route the report to the site’s authorized specialist.'),
    item('05.2','Classify remaining frame material',
      'If inspection evidence shows joined rails, note which edges remain connected and the recipe length. Compare the pattern across the same frame construction before proposing a recurring issue.',
      'Two panels show a joined corner at the entry edge. Attach both images, the lot ID and the last accepted comparison image.'),
    item('05.3','Reconcile the two discharge paths',
      'In the training sequence, frame collection and panel movement to S05 can overlap. Compare rail count, collection mass and the receiving time at Milling I. Record which path remained incomplete.',
      'Four rails appear in the collection record, but S05 has no arrival. Classify the open event as a panel transfer issue.')
  ]},
  {title:'PM 06 · S05 backsheet quality and wear evidence',topics:[
    item('06.1','Map the observed defect',
      'Use an approved inspection image to mark leading and trailing edges, panel center and affected side. Distinguish an isolated patch from a strip repeated in the same position.',
      'WO-24 · Mark the strip on P17 and compare its location with P16. Preserve an unmarked copy of each image.'),
    item('06.2','Check for a change in input material',
      'Compare the module type, declared backsheet construction and last acceptable output. Standard uses cutting resistance to judge milling depth. Its thresholds remain uncalibrated.',
      'If the first affected panel is also the first of a new module type, flag that change. Keep tool wear as an unconfirmed possibility.'),
    item('06.3','Separate collection from removal quality',
      'Review the mass of collected material and the surface inspection independently. The simulator treats extraction readiness, material recovery and surface quality as different observations.',
      'Lower collected mass with no inspection image leaves removal quality unknown. Request both the collection and inspection records.')
  ]},
  {title:'PM 07 · S06 cell layer and glass quality',topics:[
    item('07.1','Trace a glass surface concern',
      'Compare the surface inspection after S05 with the available S07 glass image for the same panel. Use the approved product criteria to distinguish intended residual material from a defect.',
      'If an image shows an uneven band, mark its location and link the earlier inspection record. Ask quality staff to classify the finding.'),
    item('07.2','Distinguish extraction and support events',
      'The simulator monitors support vacuum, extraction path and filter condition separately. Include the exact reported condition, station and event order in the service request.',
      'A filter warning followed by a transfer delay establishes timing only. Keep both entries and leave the diagnosis to qualified personnel.'),
    item('07.3','Collect evidence for specialist review',
      'Pair any Milling II cutting resistance record with the output inspection. Depth thresholds remain uncalibrated. Refer differences to the qualified specialist with the original records.',
      'Submit the image reference, panel ID, material type and last comparable output together. Request review of the measurement evidence.')
  ]},
  {title:'PM 08 · S07 glass outfeed and weighing',topics:[
    item('08.1','Review a receiving delay',
      'The simulated platform considers stack height and the mass expected after the next sheet. A pallet change can delay receipt. Compare the last S06 departure with the first confirmed S07 receipt.',
      'If a change occurred between two sheets, record the closing pallet ID, opening pallet ID and the two event times.'),
    item('08.2','Reconstruct an unexpected weight',
      'Identify the unit, gross or net basis, pallet tare and scale reference on the source record. Compare readings from the same settled stack. A missing reading must remain distinguishable from zero.',
      'A gross record and a net record for the same pallet differ by its tare. Check the weight labels before reporting a discrepancy.'),
    item('08.3','Track a missing inspection image',
      'The planned S07 equipment includes an outfeed camera. Verify the installed configuration. For a missing image, retain the receiving time, panel sequence and last verified image reference.',
      'If two images share one ID, keep both references. Ask quality staff to locate the affected sheets before closing the discrepancy.')
  ]},
  {title:'PM 09 · Plan preventive work',topics:[
    item('09.1','Locate the controlling requirement',
      'For each task record the issued manual revision, responsible role, approved interval or condition, and last verified completion. Enter the applicable basis, such as elapsed time, running hours or cycles.',
      'If only a monthly labor allowance is available, use it for staffing estimates. Request the actual task schedule before entering a due date.'),
    item('09.2','Determine what falls due next',
      'Compare each current reading with its approved due point in the same unit. When the plan specifies several limits, follow its rule for the first one reached. Record the reading date.',
      'If a service window may fall after the due point, flag the conflict for the maintenance planner and request an authorized decision.'),
    item('09.3','Prepare the work package',
      'List the equipment, affected station, approved procedure, required skills, site permits, parts, tools and verification plan. The work owner confirms readiness and any required specialist attendance.',
      'Use separate readiness entries for procedure approval, qualified staff and parts. A missing item remains open until the owner confirms it.')
  ]},
  {title:'PM 10 · Check spares and replacement records',topics:[
    item('10.1','Confirm part identity',
      'Match the installed position to the approved part number and revision. Confirm interchangeability with the supplier for custom parts. Record the source of approval before ordering a substitute.',
      'Two items share a description but carry different revisions. Request written compatibility confirmation for the equipment serial number.'),
    item('10.2','Assess stock availability',
      'Record physical stock, reserved quantity, usable stock, reorder requirement and confirmed supplier lead time. Keep unverified availability separate from confirmed inventory.',
      'Four units in stock, one reserved and one awaiting inspection leave two available for planning. Check actual stock before scheduling.'),
    item('10.3','Close the stock movement',
      'Link the issue or return transaction to the work order and replacement record. Reconcile unused spares, removed parts and stock changes. The simulator maintains a separate practice inventory.',
      'If a spare was issued but returned unused, record the return against the same job. No replacement event is due for that spare.')
  ]},
  {title:'PM 11 · Explain downtime and request support',topics:[
    item('11.1','Build one event timeline',
      'Record the first interruption, report time, response, work period, verification and authorized release. Use a single time zone and identify whether each time came from the event log or a person.',
      'For an unresolved job, leave the release time blank. Record when the open status was last checked.'),
    item('11.2','Avoid double-counting a line stop',
      'Compare the interruption windows at adjacent stations. Separate time waiting for material, service, evidence or a spare from active repair time. Report overlapping line downtime only once.',
      'Two ten-minute interruptions overlap by four minutes. Total elapsed time is sixteen minutes, subject to the agreed reporting rule.'),
    item('11.3','Prepare a support request',
      'Give the project manager the equipment ID, station, software revision, work order, symptoms, event times and impact. Include approved evidence and a contact. Exclude passwords and verification codes.',
      'WO-24 · Submit the image references, module change, meter history and affected count. Ask which additional inspection record is needed.')
  ]},
  {title:'PM 12 · Verify the outcome and hand back the record',topics:[
    item('12.1','Record the actual intervention',
      'The authorized technician records the confirmed cause, procedure and revision, completed work, component changes and supporting evidence. Preserve earlier observations and unresolved questions.',
      'If the cause remains unknown, record what was checked and who owns the next investigation. Keep the diagnosis open.'),
    item('12.2','Compare evidence against acceptance criteria',
      'Use the verification method specified for the task. Attach the recorded result, applicable criteria, reviewer and date. Only authorized site personnel can confirm return to service.',
      'WO-24 · A comparison image is available, but the quality reviewer has not accepted it. Record verification pending.'),
    item('12.3','Update the next shift',
      'In the maintenance log, link the work order, completion record and next due point. Identify any restrictions, follow-up owner and target date. Keep the signed site release with the service file.',
      'Carry an unresolved quality decision into the next shift with its owner. A completed maintenance task alone cannot release the affected lot.')
  ]}
]
