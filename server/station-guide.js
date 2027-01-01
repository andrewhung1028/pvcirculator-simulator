// Training observations from the simulator's process-steps.js and route-manual.js.
// Adapted to 3.0 Standard (Basic), 2.3 design description and README lines 21 and 95.
// Topic numbers are manual references. Lettered entries are training exercises.
const topic=(id,title,body,assumption)=>({id,title,body,assumption,status:'Simulation'})

export const stationGuide=[
  {title:'S01 · Follow a pallet through infeed',topics:[
    topic('S01-01','Identify the first panel',
      'Standard accepts only intact glass-backsheet modules with junction boxes removed upstream. Check the approved feed list and lot record before comparing the panel count and pallet mass.',
      'Training lot A has 20 prepared panels. Assign P01 to P20 in your practice log. Record any damaged or glass-glass modules separately.'),
    topic('S01-04','Recognize the repeat cycle',
      'From the second panel onward, infeed waits for the measurement station to clear. The platform then compensates for the previous descent and the layer removed. The first and repeat lift times differ.',
      'Compare P01 and P02. Record the waiting time separately from the lift time to explain a slow second panel.'),
    topic('S01-07','Trace the transfer to measurement',
      'S01 and S02 share a pickup mechanism. In the model the suction cups bring a panel to the rollers and belts. Trace a single transfer from pickup to the receiving belt.',
      'If belt travel and return overlap for two seconds, count those two seconds once when reconstructing elapsed time.')
  ]},
  {title:'S01 · Explain an infeed delay',topics:[
    topic('S01-A','Distinguish a busy receiver from a fault',
      'Check the simulated sequence at the last successful transfer. A panel still at measurement can account for an infeed wait. Look for the previous panel leaving S02 before attributing the delay to S01.',
      'P16 remains at S02 while P17 waits. Log the interval as waiting for measurement, with the start and end times.'),
    topic('S01-B','Separate missing feedback from an empty pallet',
      'The model evaluates the remaining stack after platform movement ends. An empty indication, an unavailable reading and a pending check have different meanings. Preserve the reported state in the log.',
      'The count predicts three remaining panels but feedback is unavailable. Record both observations and refer the discrepancy for review.'),
    topic('S01-C','Reconcile the pallet change',
      'Compare the initial count with transfers accepted by S02 and any outstanding panels. In the timing model, the return and loading interval belongs to the first panel of the next pallet.',
      'Twenty expected, nineteen received and one transfer pending leaves one open record. Do not count the pending panel twice.')
  ]},
  {title:'S02 · Follow feed, weighing and length checks',topics:[
    topic('S02-01','Follow the panel into position',
      'Follow the panel from the shared pickup to the receiving belts. In the model the panel centers and the belts stop. Identify the transferred panel by its sequence in the lot.',
      'Use P17 as the practice reference. Record its arrival, the end of belt travel and the first stable weighing result.'),
    topic('S02-06','Read the weight and length',
      'On Standard, S02 weighs the incoming panel and checks its length. W0 identifies the incoming mass in the model. Keep the measured length separate from the length in the selected recipe.',
      'Use columns for lot, sequence number, W0 in kg, recipe length in mm and measured length in mm. Leave missing results blank.'),
    topic('S02-15','Check the record before frame removal',
      'Match the panel sequence, mass and length check to the transfer from S02 to S04. Standard omits station 03. Record the handoff time separately from the measurement results.',
      'Link P17 to its frame record. If the next entry is P19, flag the missing sequence entry before comparing the results.')
  ]},
  {title:'S02 · Investigate a measurement mismatch',topics:[
    topic('S02-A','Compare declared and measured length',
      'Compare the length in the selected panel record with the S02 length check. Confirm the units and record the source for each value. A catalogue entry cannot fill a missing result.',
      'A catalogue length of 1.72 m equals 1,720 mm. If the display reads 1,720 mm, the units explain the apparent difference.'),
    topic('S02-B','Track an incomplete reading',
      'Review the incoming mass and panel length independently. A complete weighing record leaves the length check open if its result is missing. Preserve any status message with the time.',
      'P17 has a W0 reading but no measured length. Keep that field open and flag it for review. Retain P16 as a separate record.'),
    topic('S02-C','Prepare the exception record',
      'Record the lot, panel sequence, selected model, weight, length, units and exact message. Identify the last complete pair of results to help the reviewer trace the affected interval.',
      'If P16 matched and P17 differs, link both records and assign the open comparison to the quality lead. Leave the cause unconfirmed.')
  ]},
  {title:'S04 · Trace frame separation',topics:[
    topic('S04-01','Match the incoming panel to its recipe',
      'The model uses recipe length to prepare the frame station. The measured length serves as a cross-check. Follow the S02 transfer to the rollers and compare the panel sequence before frame separation.',
      'Match P17 to its incoming weight and length record. If the sequence differs, mark the trace incomplete.'),
    topic('S04-05','Count the separated rails',
      'After support and clamping, the simulation separates the entry short side, the exit short side and then the two long sides. Look for four independent rails in the training sequence.',
      'Use a sketch with four labeled edges. Mark each edge only when its rail appears separate. Record uncertainty if the view is obscured.'),
    topic('S04-08','Follow both output paths',
      'The unframed panel returns to roller support. The frame pieces drop to a separate collection path. In the model, panel transfer to Milling I and rail collection can finish at different times.',
      'Use one row for the panel transfer and another for the collected frame. Link both to P17 and the same input lot.')
  ]},
  {title:'S04 · Account for panels and frame material',topics:[
    topic('S04-A','Describe incomplete separation',
      'An L-shaped or U-shaped piece in the simulated separation view indicates edges still joined. Distinguish the observed shape from a diagnosis of the underlying mechanical cause.',
      'Record “two edges appear joined” with the panel ID, time and view. Refer the observation for qualified review.'),
    topic('S04-B','Check the receiving station',
      'The frame collection route may progress while the panel waits for Milling I. Compare the rail discharge record with S05 receipt to locate the waiting interval.',
      'If the frame was collected at 10:04 and S05 received the panel at 10:06, log two minutes between events. Cause remains open.'),
    topic('S04-C','Reconcile the frame count',
      'The simulation tracks two short rails and two long rails per complete frame, together with the collection result. Keep the count and actual collected mass as separate measures.',
      'Five framed panels imply twenty rail pieces in this example. If nineteen are recorded, report one unreconciled piece to the shift lead.')
  ]},
  {title:'S05 · Follow backsheet removal in Milling I',topics:[
    topic('S05-01','Check the incoming panel record',
      'The simulated mill receives the unframed panel with the backsheet uppermost. Centering and a breakage check precede milling. The model distinguishes a fixture position from a breakage result.',
      'For P17, record S04 departure, S05 arrival and the inspection outcome. If the screen lacks a result, mark it unavailable.'),
    topic('S05-03','Identify the layer being removed',
      'Milling I removes the backsheet. Standard uses cutting resistance to judge milling depth. The thresholds remain uncalibrated. The simulated cutter path illustrates motion only.',
      'Mark the leading edge, middle and trailing edge on a training sketch. Refer any resistance change to the qualified reviewer.'),
    topic('S05-06','Read the end-of-pass record',
      'The simulated sequence shows withdrawal, spindle stop and post-milling inspection. Review backsheet removal at both ends, the recovered mass and the receiving status at Milling II.',
      'Keep the inspection decision separate from the transfer time. A transfer alone cannot establish complete removal.')
  ]},
  {title:'S05 · Report backsheet quality issues',topics:[
    topic('S05-A','Locate visible residue',
      'Compare the simulated inspection view with the feed direction. Describe whether residue appears at an edge, across a band or throughout the panel. Report missing evidence separately.',
      'For a narrow strip near the trailing edge, record its position and extent as seen. Link an approved inspection photo if available.'),
    topic('S05-B','Identify a change across the lot',
      'Compare the feed lot, declared backsheet construction and available cutting resistance records for consecutive panels. Material changes can affect recovered mass and visible residue.',
      'P15 and P16 share one panel model. P17 has a different backsheet. Separate the two groups before comparing their results.'),
    topic('S05-C','Record the open decision',
      'Use the displayed event time, material fraction, inspection result and receiving station status to describe the exception. Keep the physical inspection and repair decision with the authorized team.',
      'Example entry · P17, trailing-edge residue reported, inspection note linked, recovered mass pending, quality review requested.')
  ]},
  {title:'S06 · Follow cell layer removal in Milling II',topics:[
    topic('S06-01','Recognize the incoming surface',
      'Milling II receives the exposed encapsulant after backsheet removal. The simulator shows panel centering and a breakage check. Match the incoming panel to the Milling I inspection record.',
      'Use P17 to trace a complete handoff. Keep a separate field for any unresolved Milling I observation.'),
    topic('S06-04','Distinguish the middle layers from glass',
      'Milling II separates the cell layer from the glass. Standard judges milling depth from cutting resistance. Thresholds remain uncalibrated. The thin residual film in the drawing is schematic.',
      'Label the layers on a cross-section sketch. Use the signed product specification to determine the actual residual material criteria.'),
    topic('S06-06','Identify the two output records',
      'Following the simulated milling pass, the model records the recovered fraction and checks the remaining glass surface. S07 receives the sheet when its receiving platform is available.',
      'Record the milling fraction and the glass sheet separately. Use the same panel ID to reconcile them at the end of the exercise.')
  ]},
  {title:'S06 · Review exceptions before glass outfeed',topics:[
    topic('S06-A','Distinguish the reported conditions',
      'The model distinguishes panel support vacuum, dust extraction path and filter condition. Identify which condition the event names. These observations describe different parts of the simulated system.',
      'If a filter message is displayed, preserve its wording and timestamp. Leave the underlying cause for the service team.'),
    topic('S06-B','Compare resistance and surface evidence',
      'Keep any cutting resistance record separate from the surface inspection. A resistance change alone cannot establish residual material or certify glass quality. Link both records to the panel.',
      'If P17 has a resistance record but no surface inspection result, mark the inspection pending and request quality review.'),
    topic('S06-C','Explain a delay at the exit',
      'Compare completion of inspection with the time S07 receives the glass. The first sheet after an empty pallet may require a different platform approach from subsequent sheets.',
      'For P17, record whether a pallet change coincided with the wait. Keep this interval separate from the milling duration.')
  ]},
  {title:'S07 · Trace glass into the receiving stack',topics:[
    topic('S07-01','Identify a completed transfer',
      'The simulation prepares the receiving surface and confirms the arrival of the glass. The expected incoming mass helps predict when the stack will need a replacement pallet.',
      'Pair the Milling II departure record for P17 with the S07 arrival. Record a pending transfer until both events are accounted for.'),
    topic('S07-02','Understand why the stack pauses',
      'The model considers both current stack mass and the next sheet. The receiving height changes after each sheet. Height feedback and the mass check serve separate purposes.',
      'If the example stack pauses before it appears full, review the projected next-sheet mass and record the displayed reason.'),
    topic('S07-04','Match inspection to the original panel',
      'The planned S07 equipment includes an outfeed camera. In the simulation, pair the final image and net mass with the incoming panel sequence. Verify the installed configuration at handover.',
      'In the exercise, trace P17 back to its input lot. Mark any missing image, weight or identifier as a separate open item.')
  ]},
  {title:'S07 · Close the pallet and hand off the lot',topics:[
    topic('S07-A','Separate gross and net records',
      'Compare the mass label, unit and pallet ID before using any weight. A net reading already excludes the relevant tare. Keep scale evidence with the pallet record.',
      'A gross reading of 250 kg and a 20 kg pallet give 230 kg net. These are arithmetic examples only, with no implied load rating.'),
    topic('S07-B','Explain a pallet change',
      'In the simulator, pallet preparation can overlap upstream production. Compare the last settled sheet on one pallet with the first confirmed receipt on the next to describe the transfer gap.',
      'Close pallet A after P17 and start pallet B with P18 in the practice log. Keep both IDs linked to the same incoming lot.'),
    topic('S07-C','Reconcile the final count',
      'Compare the incoming count with glass receipts, documented exceptions and panels still in process. List open discrepancies, their owners and the supporting records for the next shift.',
      'Twenty input panels, eighteen glass receipts and one documented exception leave one panel to trace. Check for an open transfer first.')
  ]}
]
