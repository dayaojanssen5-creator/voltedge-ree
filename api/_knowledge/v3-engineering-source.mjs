// Strict registered templates: operands come from the full source stem, never
// from answer options. SI prefix case is preserved. No arbitrary AI formulas.
import {REQUEST_WORDS} from './v3-expansion.mjs';
const rules=[];
const N='[+-]?(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?';
const poleWords={one:'1',three:'3',five:'5',seven:'7',nine:'9',eleven:'11',two:'2',four:'4',six:'6',eight:'8',ten:'10',twelve:'12'};
function rule(subject,method,output,template,formula){
 // Vary only the request verb. Never case-fold a whole stem or an SI prefix.
 const pattern=template.replace(/\b(?:Find|Determine|Calculate|Compute|Obtain|Evaluate)(?= )/gi,()=>REQUEST_WORDS)
  .replace(/@([a-z][a-z0-9_]*)/g,(_,key)=>'(?<'+key+'>'+N+')')
  .replace(/#years/g,'(?<years>one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|[0-9]+)')
  .replace(/#count/g,'(?<count>one|two|three|four|five|six|seven|eight|nine|ten|[0-9]+)')
  .replace(/#poles/g,'(?<poles>two|four|six|eight|ten|twelve|[0-9]+)');
 rules.push({subject,method,output,pattern:new RegExp('^'+pattern+'[.?]?$'),formula});
}
const ee=(m,u,t,f)=>rule('EE',m,u,t,f), es=(m,u,t,f)=>rule('ESAS',m,u,t,f);
// Electrical engineering
ee('series_parallel_current','A',String.raw`A @r1 Ω resistor is in series with a parallel combination of @r2 Ω and @r3 Ω resistors\. A @v V DC source feeds the network\. Find the total current`,'I = V/[R₁ + R₂R₃/(R₂+R₃)]');
ee('three_phase_line_power','kW',String.raw`A balanced three-phase load draws @i A line current from a @v V line-to-line supply at @pf lagging power factor\. Determine total real power`,'P = √3 Vᴸ Iᴸ PF');
ee('pf_correction','kvar',String.raw`A @p kW load has lagging power factor @pf1\. Find the capacitive reactive power required to improve its power factor to @pf2 lagging`,'Qc = P(tan(arccos PF₁) − tan(arccos PF₂))');
ee('transformer_efficiency','%',String.raw`A @s kVA transformer operates at @load% rated load and @pf power factor\. Core loss is @core W and full-load copper loss is @copper W\. Determine efficiency`,'η = Sout × PF / (Sout × PF + Pcore + x²Pcu,FL)');
ee('rotor_frequency','Hz',String.raw`An? #poles-pole, @f Hz induction motor (?:operates|runs) at @rpm rpm\. Calculate the rotor electrical frequency`,'fr = f(1−Nr/Ns), Ns = 120f/p');
ee('alternator_frequency','Hz',String.raw`An? #poles-pole alternator runs at @rpm rpm\. Determine the electrical frequency`,'f = pN/120');
ee('back_emf','V',String.raw`A @v V DC shunt motor takes armature current @i A\. Armature resistance is @r Ω\. Neglect brush drop\. Find the back emf`,'Eb = V − IaRa');
ee('series_rlc_current','A',String.raw`A series circuit has resistance @r Ω, inductive reactance @xl Ω and capacitive reactance @xc Ω\. Find RMS current for @v V RMS`,'I = V/√(R²+(XL−XC)²)');
ee('capacitor_energy','mJ',String.raw`A @c µF capacitor is initially charged to @v V\. Find its stored energy in millijoules`,'E = ½CV²');
ee('line_copper_loss','kW',String.raw`A balanced three-phase line delivers @p MW at @v kV line-to-line and unity power factor\. Each phase conductor has resistance @r Ω\. Calculate total copper loss`,'Pcu = 3I²R, I = P/(√3VL)');
ee('base_impedance','Ω',String.raw`A three-phase system has a base of @s MVA and @v kV line-to-line\. Find its base impedance`,'Zbase = Vbase,LL²/Sbase,3φ');
ee('bjt_emitter','mA',String.raw`A BJT in forward-active operation has beta @beta and base current @ib µA\. Determine emitter current`,'IE = (β+1)IB');
ee('rc_charge_one_tau','V',String.raw`A @r kΩ resistor charges a @c µF capacitor from a @v V ideal step, initially uncharged\. What is capacitor voltage after one time constant`,'VC(τ) = V(1−e⁻¹), τ = RC');
ee('meter_multiplier','Ω',String.raw`A 0-@i mA movement with internal resistance @r Ω is converted into a 0-@v V voltmeter\. Find the series multiplier resistance`,'Rs = Vfs/Ifs − Rm');
ee('faraday_average','V',String.raw`A @turns-turn coil links a uniform flux that changes from @flux1 mWb to @flux2 mWb in @time ms\. Find magnitude of average induced voltage`,'|Eavg| = N|ΔΦ|/Δt');
ee('current_divider','A',String.raw`Two resistors, @r1 Ω and @r2 Ω, are connected in parallel and fed by an ideal @i A DC current source\. Find the current in the @target Ω branch`,'Ibranch = I × Rother/(R₁+R₂)');
ee('delta_line_current','A',String.raw`A balanced delta-connected load takes @i A RMS in each branch\. What is its RMS line current \(nearest @precision A\)`,'IL = √3 Iphase');
ee('reflected_resistance','Ω',String.raw`An ideal transformer has @np primary turns and @ns secondary turns\. A @r Ω resistor is connected on the secondary\. What resistance is reflected to the primary`,'Rp = (Np/Ns)² Rs');
ee('induction_slip','%',String.raw`A #poles-pole, @f Hz induction motor runs at @rpm rpm\. Determine slip as a percentage of synchronous speed`,'s = (Ns−Nr)/Ns');
ee('sync_speed','rpm',String.raw`A #poles-pole synchronous motor is connected to a @f Hz supply\. Find the synchronous speed`,'Ns = 120f/p');
ee('generator_terminal','V',String.raw`A DC generator develops @v V internally and delivers @i A armature current\. Armature resistance is @r Ω; ignore brush drop\. Determine terminal voltage`,'Vt = Eg − IaRa');
ee('rl_tau','s',String.raw`An ideal @v V DC step is applied to a series @r Ω resistor and a @l H inductor, initially carrying zero current\. What is the circuit time constant`,'τ = L/R');
ee('capacitive_reactance','Ω',String.raw`A capacitor of @c µF is driven by a @f Hz sinusoidal source\. Find the magnitude of its reactance, nearest @precision Ω`,'XC = 1/(2πfC)');
ee('voltage_regulation','%',String.raw`A transformer has secondary voltage @vnl V at no load and @vfl V at rated load, with unchanged primary voltage\. Compute percent regulation relative to rated-load voltage`,'VR = (VNL−VFL)/VFL × 100%');
ee('per_unit_impedance','pu',String.raw`A @z Ω impedance is represented on a @base Ω base\. Determine its per-unit value`,'Zpu = Z/Zbase');
ee('bjt_beta','1',String.raw`In forward-active operation, a BJT collector current is @ic mA and its base current is @ib µA\. Determine DC current gain beta`,'β = IC/IB');
ee('zener_current','mA',String.raw`An ideal @vz V Zener diode holds its node at @node V\. A @vs V source feeds that node through a @r Ω resistor; a load draws @il mA\. Find the Zener current`,'IZ = (VS−VZ)/R − IL');
ee('mutual_induction','V',String.raw`Two coils have mutual inductance @m mH\. Current in the first changes uniformly at @rate A/s\. Find the magnitude of the voltage induced in the second`,'|E₂| = M|dI₁/dt|');
ee('two_wattmeter','kW',String.raw`Two wattmeters measure a balanced three-phase load, reading @w1 kW and @w2 kW\. Find the total real power`,'P = W₁ + W₂ (signed readings)');
ee('shaft_power','kW',String.raw`A motor delivers a shaft torque of @torque N·m at @rpm rpm\. Find shaft mechanical power to the nearest @precision kW`,'P = 2πNT/60');
ee('opposed_sources','A',String.raw`Two ideal voltage sources, @v1 V and @v2 V, oppose each other in a single closed series loop with resistances @r1 Ω and @r2 Ω\. Find the magnitude of loop current`,'I = |V₁−V₂|/(R₁+R₂)');
ee('three_phase_phase_power','W',String.raw`A balanced wye-connected load has @v V RMS across each phase, phase current @i A RMS, and power factor @pf lagging\. Find total real power`,'P = 3Vphase Iphase PF');
ee('transformer_voltage','V',String.raw`An ideal transformer receives @v V RMS on a @np-turn winding and supplies a @ns-turn winding\. Calculate output RMS voltage`,'Vs = Vp Ns/Np');
ee('induction_rotor_speed','rpm',String.raw`An? #poles-pole, @f Hz motor has rotor electrical frequency @fr Hz\. Determine mechanical rotor speed`,'Nr = (120f/p)(1−fr/f)');
ee('three_phase_apparent','kVA',String.raw`A three-phase alternator supplies @v V line-to-line and @i A line current\. Determine apparent power in kVA to nearest @precision kVA`,'S = √3 VL IL');
ee('motor_efficiency','%',String.raw`A DC motor consumes @p kW electrical input and loses @loss kW altogether\. Determine efficiency to nearest @precision%`,'η = (Pin−Ploss)/Pin');
ee('series_rlc_impedance','Ω',String.raw`A series circuit has R=@r Ω, X_L=@xl Ω and X_C=@xc Ω\. Find impedance magnitude`,'|Z| = √(R²+(XL−XC)²)');
ee('inductor_energy','J',String.raw`An ideal @l mH inductor carries @i A DC\. Determine stored magnetic energy`,'E = ½LI²');
ee('feeder_voltage_drop','V',String.raw`A @length km two-wire DC feeder has resistance @r Ω/km per conductor and supplies @i A\. Calculate the loop voltage drop, ignoring all other effects`,'ΔV = 2ℓrI');
ee('base_current','A',String.raw`On a balanced three-phase system, the base apparent power is @s MVA and base voltage is @v kV line-to-line\. Compute base line current to nearest @precision A`,'Ibase = Sbase/(√3 Vbase,LL)');
ee('bjt_collector','mA',String.raw`A BJT in forward-active operation has emitter current @ie mA and base current @ib µA\. Determine collector current`,'IC = IE−IB');
ee('equal_loaded_divider','V',String.raw`A @v V ideal source feeds two @r kΩ resistors in series\. A @load kΩ load is connected across the lower resistor\. Find loaded output voltage to nearest @precision V`,'Vo = V × (R∥RL)/(R + R∥RL)');
ee('rc_discharge_two_tau','V',String.raw`An initially charged capacitor at @v V discharges through an ideal resistor\. Find its voltage after two time constants, nearest @precision V`,'VC(2τ) = V0 e⁻²');
ee('meter_shunt','Ω',String.raw`A @i mA full-scale moving-coil movement has resistance @r Ω\. Determine the parallel shunt required to extend it to @total mA full scale`,'Rsh = Im Rm/(Itotal−Im)');
ee('faraday_sinusoidal','V',String.raw`A @turns-turn coil has sinusoidal flux with peak @flux mWb through each turn at @f Hz\. Find induced RMS emf, nearest @precision V`,'Erms = 2πfNΦpeak/√2');
// Engineering sciences and allied subjects
es('depreciation','PHP/year',String.raw`A machine costs ₱@cost today and has estimated salvage of ₱@salvage after @years years\. Find annual straight-line depreciation`,'D = (C−S)/n');
es('depreciation','PHP/year',String.raw`A machine costs ₱@cost, has salvage value ₱@salvage, and useful life @years years\. What is annual straight-line depreciation`,'D = (C−S)/n');
es('compound_interest','PHP',String.raw`A deposit of ₱@principal earns @rate% effective annual interest for @years years with no withdrawals\. Find the accumulated amount`,'F = P(1+i)ⁿ');
es('compound_interest','PHP',String.raw`An investment of ₱@principal earns @rate% annually compounded once per year for @years years\. Determine its ending value`,'F = P(1+i)ⁿ');
es('pipe_continuity','m/s',String.raw`Water flows steadily in a full circular pipe\. Diameter reduces from @d1 mm to @d2 mm\. Upstream mean speed is @v m/s\. Find downstream mean speed`,'v₂ = v₁(D₁/D₂)²');
es('pipe_continuity','m/s',String.raw`An incompressible liquid flows at @v m/s through a section with diameter @d1 cm\. A second section has diameter @d2 cm\. Find velocity there`,'v₂ = v₁(D₁/D₂)²');
es('friction_acceleration','m/s²',String.raw`A @mass kg crate on a horizontal surface is pulled horizontally with @force N\. Kinetic friction coefficient is @mu and g=@g m/s²\. Find acceleration`,'a = (F−μkmg)/m');
es('carnot_efficiency','%',String.raw`An ideal heat engine operates between reservoirs at @th K and @tc K\. Find its maximum thermal efficiency`,'ηmax = 1−TC/TH');
es('conduction_faces','W',String.raw`A flat wall is @length m thick, has area @area m² and thermal conductivity @k W/\(m·K\)\. Its faces are @t1°C and @t2°C\. Find steady one-dimensional heat transfer rate`,'Q̇ = kA|T₁−T₂|/L');
es('circular_stress','MPa',String.raw`A solid circular steel rod of diameter @d mm carries a concentric tensile load of @f kN\. Determine average normal stress`,'σ = F/(πd²/4)');
es('rest_distance','m',String.raw`A vehicle starts from rest and accelerates uniformly at @a m/s² for @t s\. Find distance traveled`,'s = ½at²');
es('rest_distance','m',String.raw`A vehicle accelerates uniformly from rest at @a m/s² for @t s\. Determine travel distance`,'s = ½at²');
es('molarity','mol/L',String.raw`A solution contains @moles mol of solute in a final solution volume of @volume mL\. Calculate molarity`,'M = n/Vsolution,L');
es('molarity','mol/L',String.raw`Dissolve @moles mol of solute and make the final solution volume @volume mL\. Determine molarity`,'M = n/Vsolution,L');
es('kinetic_energy','J',String.raw`A @mass kg object moves at @v m/s\. Find kinetic energy`,'KE = ½mv²');
es('hydrostatic_absolute','kPa',String.raw`A tank contains oil of density @density kg/m³ open to atmosphere\. At @h m below its surface, what is the absolute pressure if atmospheric pressure is @patm kPa and g=@g m/s²`,'Pabs = Patm + ρgh');
es('beam_right','kN',String.raw`A simply supported beam of span @span m carries a downward @force kN point load @distance m from the left support\. Find the right support reaction`,'RB = Fa/L (only stated load)');
es('beam_right','kN',String.raw`A simply supported @span m massless beam has a @force kN point load @distance m from its left support\. Determine the right support reaction`,'RB = Fa/L');
es('isochoric_pressure','kPa',String.raw`A rigid sealed vessel holds ideal gas at @p kPa absolute and @t1 K\. Heating raises temperature to @t2 K\. Find new absolute pressure`,'P₂ = P₁T₂/T₁');
es('isochoric_pressure','kPa',String.raw`An ideal gas at constant volume initially has pressure @p kPa absolute and temperature @t1 K\. It is heated to @t2 K\. Find final absolute pressure`,'P₂ = P₁T₂/T₁');
es('thin_lens_real','cm',String.raw`An object is @d cm from a thin converging lens of focal length @f cm\. Find the real image distance`,'di = fdo/(do−f)');
es('npv_one_year','PHP',String.raw`A project requires ₱@cost now and returns ₱@cash exactly one year later, with no other cash flows\. At a @rate% annual discount rate, find net present value`,'NPV = −C₀ + CF₁/(1+i)');
es('simple_interest','PHP',String.raw`A loan of ₱@principal earns simple interest at @rate% annually for @years years\. Find interest alone`,'I = Pin');
es('mass_flow','kg/s',String.raw`Water has density @density kg/m³ and flows at @v m/s through a pipe of area @area m²\. Determine mass flow`,'ṁ = ρAv');
es('net_acceleration','m/s²',String.raw`A @mass kg block has horizontal net force of @force N\. Determine acceleration`,'a = Fnet/m');
es('cycle_efficiency','%',String.raw`A heat engine receives @qin kJ and rejects @qout kJ during each complete cycle\. Determine thermal efficiency`,'η = (Qin−Qout)/Qin');
es('sensible_heat','kJ',String.raw`Raise @mass kg of water by @delta K\. Use specific heat @c kJ/\(kg·K\)\. Determine heat transferred`,'Q = mcΔT');
es('strain','1',String.raw`A @length m rod elongates by @delta mm under tension\. Find engineering normal strain`,'ε = ΔL/L');
es('hydrostatic_gauge','kPa',String.raw`At a depth of @h m below an open water surface, calculate gauge pressure using ρ=@density kg/m³ and g=@g m/s²`,'Pg = ρgh');
es('beam_midpoint','kN',String.raw`A @force kN weight acts at the midpoint of a simply supported massless beam with supports at both ends\. Find one support reaction`,'R = F/2');
es('perpetuity','PHP',String.raw`A permanent annual payment of ₱@cash is discounted at @rate% per year; first payment is one year from now\. Find its present worth`,'P = A/i');
es('break_even','units',String.raw`A manufacturer has monthly fixed costs of ₱@fixed\. Each unit sells for ₱@price; variable cost is ₱@cost per unit\. Find break-even monthly sales volume`,'N = F/(p−v), round up to whole units');
es('kinetic_friction','N',String.raw`A @mass kg block slides at constant velocity across a horizontal surface with kinetic friction coefficient @mu\. Use g=@g m/s²\. Find the friction force magnitude`,'Fk = μkmg');
es('refrigerator_cop','1',String.raw`A refrigerator removes @q J from its cold space per cycle and consumes @work J of work\. Determine its refrigeration coefficient of performance`,'COPR = QL/W');
es('conduction_delta','W',String.raw`A plane slab of thickness @length m, area @area m², and thermal conductivity @k W/\(m·K\) has a steady temperature difference of @delta K\. Find heat transfer rate`,'Q̇ = kAΔT/L');
es('axial_stress','MPa',String.raw`A solid bar has cross-sectional area @area mm² and axial tensile force @force kN\. Find average tensile normal stress`,'σ = F/A');
es('projectile_height','m',String.raw`A ball is thrown vertically upward at @v m/s; neglect drag and use g=@g m/s²\. Determine maximum height above the release point`,'hmax = v₀²/(2g)');
es('molarity_mass','mol/L',String.raw`A solution contains @mass g of glucose \(molar mass @mw g/mol\) in @volume mL final volume\. Find molarity`,'M = (m/MW)/Vsolution,L');
es('spring_energy','J',String.raw`A spring of constant @k N/m is compressed by @x m\. Find elastic potential energy`,'E = ½kx²');
es('hydraulic_power','W',String.raw`At steady flow, a water pump raises @q m³/s through a @h m head\. Use density @density kg/m³ and g=@g m/s²; neglect losses\. Find hydraulic power`,'Ph = ρgQH');
es('isothermal_pressure','kPa',String.raw`An ideal gas undergoes isothermal expansion from @v1 L at @p kPa absolute to @v2 L\. Find final absolute pressure`,'P₂ = P₁V₁/V₂');
es('light_speed','m/s',String.raw`Light travels from vacuum into a medium with refractive index @index\. Use vacuum light speed @mantissa×10⁸ m/s\. Find its speed in the medium`,'v = c/n');
es('undiscounted_cash','PHP',String.raw`A machine earns ₱@cash net cash inflow per year for @years years, with zero salvage value\. At zero discount rate, find total undiscounted net inflow`,'F = A × n');

// Common alternate wording; the same registered formulas and domain gates apply.
ee('series_parallel_current','A',String.raw`Find total DC current when a @v V source feeds @r1 Ω in series with @r2 Ω and @r3 Ω in parallel`,'I = V/[R₁ + R₂R₃/(R₂+R₃)]');
ee('three_phase_line_power','kW',String.raw`A balanced three-phase load has line voltage @v V, line current @i A and lagging power factor @pf\. Calculate total real power in kW`,'P = √3 VL IL PF');
ee('pf_correction','kvar',String.raw`Determine the capacitor bank rating in kvar to improve a @p kW load from @pf1 lagging to @pf2 lagging power factor`,'Qc = P(tan(arccos PF₁) − tan(arccos PF₂))');
ee('sync_speed','rpm',String.raw`Calculate the synchronous speed of a #poles-pole motor supplied at @f Hz`,'Ns = 120f/p');
ee('reflected_resistance','Ω',String.raw`An ideal transformer has turns ratio @np:@ns \(primary:secondary\) and secondary resistance @r Ω\. Find the reflected primary resistance`,'Rp = (Np/Ns)² Rs');
ee('series_rlc_impedance','Ω',String.raw`Find the magnitude of the impedance of a series RLC circuit with R=@r Ω, X_L=@xl Ω, X_C=@xc Ω`,'|Z| = √(R²+(XL−XC)²)');
ee('capacitive_reactance','Ω',String.raw`For a @c µF capacitor at @f Hz, calculate capacitive reactance to the nearest @precision Ω`,'XC = 1/(2πfC)');
ee('two_wattmeter','kW',String.raw`For a balanced three-phase load the two wattmeter readings are @w1 kW and @w2 kW\. Calculate total active power`,'P = W₁ + W₂');
ee('meter_shunt','Ω',String.raw`Find the resistance of a parallel shunt to extend a @i mA movement of @r Ω to @total mA full-scale current`,'Rsh = Im Rm/(Itotal−Im)');
ee('generator_terminal','V',String.raw`Find the terminal voltage of a DC generator with generated emf @v V and armature current @i A, armature resistance @r Ω, neglecting brush drop`,'Vt = Eg − IaRa');
ee('base_impedance','Ω',String.raw`Calculate three-phase base impedance using @s MVA base power and @v kV line-to-line base voltage`,'Zbase = Vbase,LL²/Sbase,3φ');
ee('inductor_energy','J',String.raw`Calculate magnetic energy stored in an ideal @l mH inductor carrying @i A`,'E = ½LI²');
es('depreciation','PHP/year',String.raw`Find yearly straight-line depreciation for an asset with first cost ₱@cost, salvage value ₱@salvage and life @years years`,'D = (C−S)/n');
es('compound_interest','PHP',String.raw`Calculate the future worth of ₱@principal invested for @years years at @rate% compounded annually`,'F = P(1+i)ⁿ');
es('pipe_continuity','m/s',String.raw`For steady incompressible flow in a pipe of diameter @d1 cm carrying liquid at @v m/s, calculate speed where the diameter is @d2 cm`,'v₂ = v₁(D₁/D₂)²');
es('carnot_efficiency','%',String.raw`Find the Carnot efficiency of an engine between a hot reservoir of @th K and a cold reservoir of @tc K`,'ηmax = 1−TC/TH');
es('molarity','mol/L',String.raw`Calculate molarity when @moles mol of solute is present in @volume mL of solution`,'M = n/Vsolution,L');
es('axial_stress','MPa',String.raw`Find tensile stress in a bar carrying @force kN over a cross-sectional area of @area mm²`,'σ = F/A');
es('thin_lens_real','cm',String.raw`A converging thin lens has focal length @f cm and object distance @d cm\. Determine real image distance`,'di = fdo/(do−f)');
es('hydraulic_power','W',String.raw`Find hydraulic power for steady flow @q m³/s, net head @h m, density @density kg/m³ and gravity @g m/s²`,'Ph = ρgQH');
es('rest_distance','m',String.raw`Calculate the displacement of an object initially at rest with constant acceleration @a m/s² over @t s`,'s = ½at²');
es('kinetic_energy','J',String.raw`Calculate the kinetic energy of a mass of @mass kg traveling at @v m/s`,'KE = ½mv²');
es('simple_interest','PHP',String.raw`Find the simple interest on ₱@principal for @years years at an annual interest rate of @rate%`,'I = Pin');
es('refrigerator_cop','1',String.raw`A refrigerator extracts @q J of heat from the cold reservoir per cycle using @work J of work\. Calculate COP`,'COPR = QL/W');

// Alternate textbook phrasing with unchanged registered equations and strict units.
ee('three_phase_line_power','kW',String.raw`A balanced three-phase load draws @i A at @v V line voltage and @pf power factor\. Find (?:the )?real power`,'P = √3 VL IL PF');
ee('induction_slip','%',String.raw`A #poles-pole, @f Hz induction motor (?:operates|runs) at @rpm rpm\. Determine (?:its|the) percentage slip`,'s = (Ns−Nr)/Ns');
es('compound_interest','PHP',String.raw`An investment of ₱@principal earns @rate% annual compound interest\. Determine (?:its|the) future value after #years years`,'F = P(1+i)ⁿ');
es('depreciation','PHP/year',String.raw`Equipment costing ₱@cost has a salvage value of ₱@salvage and a useful life of @years years\. Determine (?:its|the) annual straight-line depreciation`,'D = (C−S)/n');
es('carnot_efficiency','%',String.raw`A heat engine operates between reservoirs at @th K and @tc K\. Find (?:its|the) maximum theoretical efficiency`,'ηmax = 1−TC/TH');
es('kinetic_energy','J',String.raw`Determine (?:the )?kinetic energy of a @mass kg object moving at @v m/s`,'KE = ½mv²');
es('axial_stress','MPa',String.raw`A steel rod with a cross-sectional area of @area mm² carries an axial tensile force of @force kN\. Determine (?:the )?tensile stress`,'σ = F/A');

// EE qualification repairs: full-source grammars with explicit quantity roles.
// The same method applies to alternative wording and arbitrary valid values;
// answer options never select the equation or fill an absent quantity.
ee('three_phase_conductor_loss','W',String.raw`(?:A|The) balanced three-phase (?:line|feeder) (?:carries|conducts) @i A(?: (?:per phase|in each conductor))?[,;.] resistance (?:is |of )?@r Ω per (?:phase )?conductor\. Determine (?:its |the )?total (?:copper|resistive|I²R) loss`,'Pcu = 3I²Rphase');
ee('three_phase_conductor_loss','W',String.raw`(?:A|The) balanced three-phase (?:line|feeder) has @r Ω resistance per (?:phase )?conductor and carries @i A(?: line current)?\. Determine (?:its |the )?total (?:copper|resistive) loss`,'Pcu = 3I²Rphase');
ee('transformer_fractional_copper_loss','W',String.raw`At full[- ]load, (?:a|the) transformer has @copper W copper loss\. Find (?:the )?copper loss at @load% (?:of (?:its |the )?)?rated current`,'Pcu = Pcu,FL × (I/Irated)²');
ee('transformer_fractional_copper_loss','W',String.raw`(?:A|The) transformer has (?:a )?full[- ]load copper loss of @copper W\. Determine (?:its |the )?copper loss (?:when operating )?at @load% of (?:its |the )?rated current`,'Pcu = Pcu,FL × (I/Irated)²');
ee('reactive_from_real_pf','kvar',String.raw`(?:A|The) @p kW load (?:operates|runs) at (?:a )?@pf lagging power factor\. Find (?:the )?reactive power(?: before correction)?`,'Q = P tan(arccos PF)');
ee('reactive_from_real_pf','kvar',String.raw`(?:A|The) load (?:absorbs|consumes|draws) @p kW(?: of real power)? at (?:a )?lagging power factor of @pf\. Determine (?:its |the )?reactive power`,'Q = P tan(arccos PF)');
ee('inductor_energy_henry','J',String.raw`(?:A|An|The) (?:ideal |linear )?@l H inductor carries @i A(?: DC)?\. Determine (?:its |the )?(?:stored magnetic energy|magnetic energy stored|energy stored)`,'E = ½LI²');
ee('inductor_energy_henry','J',String.raw`(?:A|An|The) (?:ideal |linear )?inductor (?:of|with inductance) @l H carries (?:a current of )?@i A(?: DC)?\. Find (?:its |the )?(?:stored magnetic energy|magnetic energy stored|energy stored)`,'E = ½LI²');
ee('dc_motor_input_power','W',String.raw`(?:A|The) @v V DC motor (?:draws|takes) @i A\. Determine (?:its |the )?electrical input power`,'Pin = VI');
ee('dc_motor_input_power','W',String.raw`(?:A|The) DC motor (?:draws|takes) @i A (?:from|at) (?:a )?@v V(?: supply)?\. Find (?:its |the )?electrical input power`,'Pin = VI');
ee('inductive_reactance_mh','Ω',String.raw`(?:A|An|The) @l mH inductor (?:carries a|is supplied with a) @f Hz sinusoidal current\. Determine (?:its |the )?inductive reactance`,'XL = 2πfL');
ee('inductive_reactance_mh','Ω',String.raw`Find (?:the )?inductive reactance of (?:a|an) @l mH inductor at @f Hz`,'XL = 2πfL');
ee('capacitive_reactance_uf','Ω',String.raw`Find (?:the )?capacitive reactance of (?:a|an) @c µF capacitor at @f Hz`,'XC = 1/(2πfC)');
ee('capacitive_reactance_uf','Ω',String.raw`(?:A|The) @c µF capacitor is (?:connected to|driven by) (?:a )?@f Hz (?:sinusoidal )?(?:source|supply)\. Determine (?:its |the )?capacitive reactance`,'XC = 1/(2πfC)');

// ESAS: preserve explicit physical roles, SI scale and boundary conditions.
// These are source grammars, not answer-key patterns; all numeric inputs vary.
es('book_value_sl','PHP',String.raw`(?:An|The) asset costs (?:₱|P)@cost, salvage value (?:₱|P)@salvage, with useful life @years years\. Under straight-line depreciation, find book value at the end of year @age`,'BV = C − t(C−S)/n');
es('book_value_sl','PHP',String.raw`(?:A|The) machine costs (?:₱|P)@cost and has (?:a )?salvage value of (?:₱|P)@salvage after @years years\. Using straight-line depreciation, determine (?:its |the )?book value after @age years`,'BV = C − t(C−S)/n');
es('refrigerator_cop','1',String.raw`(?:A|The) refrigerator (?:removes|extracts) @q kJ from the cold (?:compartment|space) each cycle and (?:consumes|requires) @work kJ (?:of )?work in that cycle\. Determine (?:its |the )?COP`,'COPR = QL/W');
es('refrigerator_cop','1',String.raw`(?:A|The) refrigerator (?:removes|extracts) @q kJ of heat per cycle from (?:its |the )?cold space and requires @work kJ of work per cycle\. Find (?:its |the )?coefficient of performance`,'COPR = QL/W');
es('hydrostatic_gauge','kPa',String.raw`(?:A|The) stationary liquid of density @density kg/m³ has an open free surface\. Find gauge pressure @h m below it, using g\s*=\s*@g m/s²`,'Pg = ρgh');
es('hydrostatic_gauge','kPa',String.raw`(?:A|The) static liquid has density @density kg/m³ and an open surface\. Use g\s*=\s*@g m/s²\. Determine (?:the )?gauge pressure at a depth of @h m`,'Pg = ρgh');
es('work_aligned','J',String.raw`(?:A|The) constant horizontal force of @force N moves an object @d m in the direction of the force\. Find (?:the )?work done`,'W = Fd');
es('work_aligned','J',String.raw`(?:A|The) body is displaced @d m in the direction of a constant @force N force\. Determine (?:the )?work done by (?:the|that) force`,'W = Fd');
es('inelastic_opposed','m/s',String.raw`(?:A|The) @m1 kg (?:cart|body) moves right at @v1 m/s and collides with a @m2 kg (?:cart|body) moving left at @v2 m/s\. They stick together\. Find (?:the )?final signed velocity \(right positive\)`,'vf = (m₁v₁−m₂v₂)/(m₁+m₂)');
es('inelastic_opposed','m/s',String.raw`(?:A|The) @m1 kg cart moving right at @v1 m/s strikes a @m2 kg cart moving left at @v2 m/s\. The carts stick together\. Determine (?:the )?final signed velocity \(right positive\)`,'vf = (m₁v₁−m₂v₂)/(m₁+m₂)');
es('carnot_efficiency','%',String.raw`(?:A|The) reversible heat engine receives heat at @th K and rejects heat at @tc K\. Determine (?:its |the )?thermal efficiency`,'η = 1−TC/TH');
es('carnot_efficiency','%',String.raw`(?:A|The) reversible heat engine operates between a hot reservoir at @th K and a cold reservoir at @tc K\. Find (?:its |the )?thermal efficiency`,'η = 1−TC/TH');
es('beam_reaction_n','N',String.raw`(?:A|The) simply supported (?:weightless|massless) beam spans @span m\. A downward point (?:force|load) of @force N is applied @distance m from the left support\. Find (?:the )?vertical reaction at the right support`,'RB = Fa/L');
es('beam_reaction_n','N',String.raw`(?:A|The) weightless simply supported beam of span @span m carries a downward point load of @force N at @distance m from its left support\. Determine (?:the )?right support reaction`,'RB = Fa/L');
es('net_force','N',String.raw`(?:A|The) (?:body|object|cart) of mass @mass kg accelerates at @a m/s²\. Determine (?:the |its )?net force`,'Fnet = ma');
es('net_force','N',String.raw`Find (?:the )?net force on a @mass kg (?:body|object) accelerating at @a m/s²`,'Fnet = ma');
es('sensible_heat','kJ',String.raw`Heat @mass kg of water through @delta °C without phase change\. Take specific heat as @c kJ/\(kg·°C\)\. Find (?:the )?required heat`,'Q = mcΔT');
es('sensible_heat','kJ',String.raw`(?:A|The) @mass kg sample of water is heated by @delta °C without phase change\. Its specific heat is @c kJ/\(kg·°C\)\. Determine (?:the )?heat absorbed`,'Q = mcΔT');
es('pipe_flow_cm','L/s',String.raw`(?:An|The) incompressible (?:liquid|fluid) flows at mean speed @v m/s in a circular pipe with internal diameter @d cm\. Find volumetric flow in L/s`,'Q = πd²v/4');
es('pipe_flow_cm','L/s',String.raw`(?:A|The) full circular pipe of internal diameter @d cm carries incompressible liquid at mean speed @v m/s\. Determine volumetric flow in L/s`,'Q = πd²v/4');
es('kinetic_energy','J',String.raw`(?:A|The) (?:cart|body|object) of mass @mass kg (?:travels|moves) at @v m/s\. Determine (?:its |the )?translational kinetic energy`,'KE = ½mv²');
es('thermal_extension_micro','mm',String.raw`(?:A|The) freely expanding bar has length @length m and (?:linear expansion )?coefficient @alpha×10⁻⁶ */°C\. Its temperature rises by @delta °C\. Find (?:its |the )?extension`,'ΔL = αLΔT');
es('thermal_extension_micro','mm',String.raw`(?:An|The) unrestrained rod has length @length m and linear expansion coefficient @alpha×10⁻⁶ */°C\. Its temperature increases by @delta °C\. Determine (?:its |the )?extension`,'ΔL = αLΔT');
es('axial_stress','MPa',String.raw`(?:A|The) prismatic bar under uniform axial tension carries @force kN on cross-sectional area @area mm²\. Find (?:the )?normal stress`,'σ = F/A');
es('rigid_tank_pressure','kPa',String.raw`(?:An|The) ideal gas at @p kPa absolute and @t1 K occupies @volume m³ in a sealed rigid tank\. Heat it to @t2 K\. Find (?:the )?final absolute pressure`,'P₂ = P₁T₂/T₁');
es('rigid_tank_pressure','kPa',String.raw`(?:A|The) sealed rigid tank of volume @volume m³ contains ideal gas at @p kPa absolute and @t1 K\. The gas is heated to @t2 K\. Determine (?:the )?final absolute pressure`,'P₂ = P₁T₂/T₁');
es('semiannual_interest','PHP',String.raw`(?:An|The) account receives a single deposit of (?:₱|P)@principal at @rate% nominal annual interest compounded semiannually\. Find (?:its |the )?value after @years years`,'F = P(1+r/2)^(2t)');
es('semiannual_interest','PHP',String.raw`(?:A|The) single investment of (?:₱|P)@principal earns @rate% nominal annual interest compounded twice per year\. Determine (?:its |the )?future value after @years years`,'F = P(1+r/2)^(2t)');

// Additional explicit EE quantity-role grammars.
ee('feeder_drop_m','V',String.raw`A two-wire DC feeder is @length m long one-way\. Each conductor has resistance @r Ω/km\. The load draws @i A\. Find voltage drop across the complete loop`,'ΔV = 2ℓrI/1000');
ee('voltage_divider','V',String.raw`A @v V source is connected across @r1 kΩ and @r2 kΩ in series\. Find the voltage across the @target kΩ resistor`,'Vtarget = V Rtarget/(R1+R2)');
ee('kcl_branch','A',String.raw`At a junction, @i1 A and @i2 A enter; @i3 A leaves through one branch\. Determine the current leaving through the other branch`,'Iout = I1+I2−I3');
ee('rotor_frequency','Hz',String.raw`An? #poles-pole induction motor is supplied at @f Hz and runs at @rpm rpm\. Determine its rotor current frequency`,'fr = f(1−Nr/Ns), Ns = 120f/p');
ee('wye_resistive_line','A',String.raw`A balanced wye load has phase resistance @r Ω, supplied at @v V line-to-line\. Determine line current to the nearest @precision A`,'IL = VL/(√3 Rphase)');
ee('equal_parallel_current','A',String.raw`A @v V DC supply feeds #count @r Ω resistors connected in parallel\. Determine the total source current`,'I = nV/R');
ee('ideal_transformer_current','A',String.raw`A lossless transformer has a @vp V primary and a @vs V secondary\. A @i A secondary current flows\. Find primary current`,'Ip = Vs Is/Vp');
ee('diode_forward_current','mA',String.raw`A silicon diode with constant @vd V forward drop is in series with @r Ω and a @v V DC source\. Find forward current`,'I = (V−Vd)/R');
ee('series_rl_current','A',String.raw`A @v V RMS source supplies a series circuit with resistance @r Ω and inductive reactance @xl Ω\. Find the RMS current`,'I = V/√(R²+XL²)');
ee('pf_from_pq','1',String.raw`A single-phase load absorbs @p kW and @q kvar inductive\. Find its power factor`,'PF = P/√(P²+Q²)');
ee('generator_emf','V',String.raw`A DC generator delivers @i A through its armature resistance of @r Ω\. Terminal voltage is @v V; neglect brush drop\. Find generated emf`,'Eg = Vt+IaRa');
ee('energy_minutes','kWh',String.raw`A @p kW motor runs for @t minutes at its stated electrical input power\. Find consumed energy`,'E = P t/60');
ee('mmf','A-turns',String.raw`A @turns-turn coil carries @i A\. Find its magnetomotive force`,'MMF = NI');
ee('inverting_gain','V',String.raw`An ideal inverting op-amp has @rf kΩ feedback resistance and @ri kΩ input resistance\. With @v V input and no saturation, find output voltage`,'Vo = −Rf Vi/Ri');
ee('rlc_resonance_uf','Hz',String.raw`For a series RLC circuit with L\s*=\s*@l H and C\s*=\s*@c µF, find resonant frequency`,'f = 1/(2π√LC)');
ee('base_impedance','Ω',String.raw`On a three-phase base of @s MVA and @v kV line-to-line, determine base impedance`,'Zbase = VLL²/S');
ee('three_phase_reactive','kvar',String.raw`A balanced three-phase load draws @i A at @v V line-to-line and @pf lagging power factor\. Find reactive power`,'Q = √3 VL IL √(1−PF²)');
ee('loop_dissipation','W',String.raw`A cable carries @i A and has total loop resistance @r Ω\. Find power dissipated in the cable`,'P = I²Rloop');
ee('alternator_frequency','Hz',String.raw`An? #poles-pole synchronous generator rotates at @rpm rpm\. Determine generated electrical frequency`,'f = pN/120');
ee('motor_shaft_efficiency','%',String.raw`A motor delivers @out kW shaft power while drawing @p kW electrical power\. Find efficiency`,'η = Pout/Pin × 100%');
ee('wheatstone_r4','Ω',String.raw`A Wheatstone bridge is balanced when R1/R2=R3/R4\. If R1=@r1 Ω, R2=@r2 Ω and R3=@r3 Ω, find R4`,'R4 = R2 R3/R1');
ee('bjt_collector_beta','mA',String.raw`A transistor has β=@beta and base current @ib µA in forward-active operation\. Find collector current`,'IC = βIB');
ee('rc_tau_uf','s',String.raw`An initially uncharged @c µF capacitor charges through @r kΩ\. Determine the time constant`,'τ = RC');
ee('series_caps_uf','µF',String.raw`Two capacitors of @c1 µF and @c2 µF are connected in series\. Determine equivalent capacitance`,'Ceq = C1 C2/(C1+C2)');
ee('signal_frequency','Hz',String.raw`A sinusoidal signal completes @cycles cycles in @t s\. Determine frequency`,'f = N/t');
ee('transformer_emf_444','V',String.raw`A transformer secondary has @turns turns, frequency @f Hz and maximum sinusoidal core flux @flux mWb\. Determine RMS induced emf using 4\.44 factor`,'E = 4.44fNΦmax');
ee('rotor_speed_slip','rpm',String.raw`An? #poles-pole motor operates at @f Hz with @slip% slip\. Determine rotor speed`,'Nr = (120f/p)(1−s)');
ee('current_transformer_ratio','A',String.raw`An ideal current transformer is rated @ip:@isr A\. If primary current is @i A, find secondary current`,'Is = Ip(actual) × Is(rated)/Ip(rated)');
ee('field_voltage_mm','V',String.raw`A uniform electric field of @e V/m exists between parallel plates @d mm apart\. Find voltage difference magnitude`,'V = E d');
ee('three_phase_unity_mw','MW',String.raw`A three-phase @v kV load draws @i A at unity power factor\. Find active power in MW`,'P = √3 VL IL');
ee('capacitor_charge_nf','µC',String.raw`A @c nF capacitor is charged to @v V\. Find its charge`,'Q = CV');
ee('sinusoidal_rms','V',String.raw`A sinusoidal voltage has @v V peak\. Determine RMS voltage`,'Vrms = Vpeak/√2');
ee('current_density_mm','A/mm²',String.raw`A copper conductor has cross section @area mm² and carries @i A\. Find average current density in A/mm²`,'J = I/A');
ee('buck_ccm','V',String.raw`An ideal continuous-conduction buck converter has @v V DC input and duty ratio @d\. Find steady-state output voltage`,'Vo = D Vin');
ee('shaft_power_kw','kW',String.raw`A motor develops @torque N·m shaft torque at @rpm rpm\. Determine mechanical power`,'P = 2πNT/60');
ee('charge_ah','Ah',String.raw`A @v V battery bank supplies a steady @i A for @t hours\. Determine charge removed`,'Q = It');
ee('conductance_ms','mS',String.raw`A resistor has resistance @r kΩ\. Find its conductance`,'G = 1/R');
ee('fault_mva','MVA',String.raw`A @s MVA source has @x% reactance on its own base\. Neglect resistance; find three-phase short-circuit MVA at its terminals`,'Ssc = Sbase/Xpu');
export function engineeringSourcePlan(q){
 if(typeof q!=='string'&&q?.needsImage!==false)return null;
 const raw=typeof q==='string'?q:q?.question;
 if(typeof raw!=='string'||raw.length>2200)return null;
 const marks=[...raw.matchAll(/(?:^|\n)[ \t]*([A-D])[.)][ \t]+/g)];
 if(marks.length!==4||marks.map(m=>m[1]).join('')!=='ABCD')return null;
 const stem=raw.slice(0,marks[0].index).trim().replace(/^\d+[.)]\s+/,'').replace(/\s+/g,' ').replace(/[−–]/g,'-').replace(/μ/g,'µ').replace(/\bkiloohms?\b/g,'kΩ').replace(/\bohms?\b/g,'Ω').replace(/\bmicrofarads?\b/g,'µF').replace(/\bmicroamperes?\b/g,'µA').replace(/(?<=\d) seconds?\b/g,' s');
 for(const r of rules){
  const m=stem.match(r.pattern);if(!m)continue;
  const givens=Object.fromEntries(Object.entries(m.groups||{}).map(([k,v])=>[k,poleWords[v]??v.replace(/,/g,'')]));
  return {model:'engineering_registered',method:r.method,givens,output_unit:r.output};
 }
 return null;
}
export function engineeringEvidence(plan,question){const rebuilt=engineeringSourcePlan(question);return !!rebuilt&&JSON.stringify(rebuilt)===JSON.stringify(plan);}
export function engineeringMethod(method){const r=rules.find(r=>r.method===method);return r&&{subject:r.subject,formula:r.formula};}
