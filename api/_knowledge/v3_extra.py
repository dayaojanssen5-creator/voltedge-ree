"""Trusted V3 relationships; no expressions from users or AI are executed."""
import math
from . import v3_equations as eq

EXTRA_UNITS = {'F':('capacitance',1),'µF':('capacitance',1e-6),'nF':('capacitance',1e-9),'pF':('capacitance',1e-12),'Pa':('stress',1),'kPa':('stress',1e3),'MPa':('stress',1e6),'GPa':('stress',1e9),'N':('force',1),'kN':('force',1e3),'kg':('mass',1),'g':('mass',.001),'phases':('count',1),'terms':('count',1),'mm²':('area',1e-6),'mm':('length',.001)}
EXTRA_UNITS.update({'H/km':('inductance_per_length',1e-3),'mH/km':('inductance_per_length',1e-6),'H/m':('inductance_per_length',1),'µH/m':('inductance_per_length',1e-6),'F/km':('capacitance_per_length',1e-3),'nF/km':('capacitance_per_length',1e-12),'F/m':('capacitance_per_length',1),'pF/m':('capacitance_per_length',1e-12)})
EXTRA_UNITS.update({'Ω·m':('resistivity',1),'kg/m³':('density',1),'m/s²':('acceleration',1)})
EXTRA_UNITS.update({'°C':('temperature_difference',1),'/°C':('thermal_coefficient',1)})

EXTRA_UNITS.update({'H':('inductance',1),'mH':('inductance',1e-3),'µH':('inductance',1e-6)})
EXTRA_UNITS.update({'mJ':('energy',1e-3),'K':('absolute_temperature',1),'N·m':('torque',1),'kN·m':('torque',1000)})
EXTRA_RELATIONS = {
 'inductor_energy':('linear_inductor',{'magnetic_energy':'energy','inductance':'inductance','current':'current'},lambda x:2*x['magnetic_energy']-x['inductance']*x['current']**2),
 'per_unit_base_conversion':('per_unit_conversion',{'old_impedance_pu':'fraction','new_impedance_pu':'fraction','old_base_voltage':'voltage','new_base_voltage':'voltage','old_base_va':'apparent_power','new_base_va':'apparent_power'},lambda x:x['new_impedance_pu']*x['new_base_voltage']**2*x['old_base_va']-x['old_impedance_pu']*x['old_base_voltage']**2*x['new_base_va']),
 'hyperbola_focal_distance':('hyperbola_geometry',{'hyperbola_focus':'length','transverse_semiaxis':'length','conjugate_semiaxis':'length'},lambda x:x['hyperbola_focus']**2-x['transverse_semiaxis']**2-x['conjugate_semiaxis']**2),
 'conditional_probability':('conditional_probability',{'conditional_probability':'fraction','conditioning_probability':'fraction','joint_probability':'fraction'},lambda x:x['conditional_probability']*x['conditioning_probability']-x['joint_probability']),
 'carnot_efficiency':('carnot_engine',{'carnot_efficiency':'fraction','hot_temperature':'absolute_temperature','cold_temperature':'absolute_temperature'},lambda x:x['carnot_efficiency']*x['hot_temperature']-x['hot_temperature']+x['cold_temperature']),
 'shaft_power':('rotating_shaft',{'shaft_power':'power','shaft_torque':'torque','shaft_speed':'rpm'},lambda x:x['shaft_power']-2*math.pi*x['shaft_speed']*x['shaft_torque']/60),

 'series_lc_resonance':('series_lc_resonance',{'resonant_frequency':'frequency','inductance':'inductance','capacitance':'capacitance'},lambda x:4*math.pi**2*x['resonant_frequency']**2*x['inductance']*x['capacitance']-1),
 'ellipse_focal_distance':('ellipse_geometry',{'focal_distance':'length','semimajor_axis':'length','semiminor_axis':'length'},lambda x:x['focal_distance']**2-x['semimajor_axis']**2+x['semiminor_axis']**2),
 'hydrostatic_gauge_pressure':('hydrostatic_gauge',{'gauge_pressure':'stress','density':'density','gravity':'acceleration','depth':'length'},lambda x:x['gauge_pressure']-x['density']*x['gravity']*x['depth']),
 'turbine_output':('turbine',{'turbine_output_power':'power','density':'density','gravity':'acceleration','flow':'flow','head':'length','efficiency':'fraction'},lambda x:x['turbine_output_power']-eq.hydraulic_power(x['density'],x['gravity'],x['flow'],x['head'])*x['efficiency']),
 'thermal_free_expansion':('thermal_expansion',{'thermal_extension':'length','original_length':'length','temperature_change':'temperature_difference','thermal_coefficient':'thermal_coefficient'},lambda x:x['thermal_extension']-x['thermal_coefficient']*x['original_length']*x['temperature_change']),
 'series_rlc_magnitude':('series_rlc',{'impedance_magnitude':'resistance','resistance':'resistance','inductive_reactance':'resistance','capacitive_reactance':'resistance'},lambda x:x['impedance_magnitude']**2-x['resistance']**2-(x['inductive_reactance']-x['capacitive_reactance'])**2),
 'shunt_armature_current':('shunt_motor',{'armature_current':'current','line_current':'current','field_current':'current'},lambda x:x['armature_current']+x['field_current']-x['line_current']),
 'shunt_back_emf':('shunt_motor',{'back_emf':'voltage','terminal_voltage':'voltage','armature_current':'current','armature_resistance':'resistance'},lambda x:x['back_emf']+x['armature_current']*x['armature_resistance']-x['terminal_voltage']),
 'loaded_divider':('loaded_divider',{'load_voltage':'voltage','source_voltage':'voltage','upper_resistance':'resistance','lower_resistance':'resistance','load_resistance':'resistance'},lambda x:x['load_voltage']*(x['upper_resistance']*(x['lower_resistance']+x['load_resistance'])+x['lower_resistance']*x['load_resistance'])-x['source_voltage']*x['lower_resistance']*x['load_resistance']),
 'delta_resistive_current':('delta_resistive',{'line_current':'current','line_voltage':'voltage','phase_resistance':'resistance'},lambda x:x['line_current']*x['phase_resistance']-math.sqrt(3)*x['line_voltage']),
 'two_wire_loop':('two_wire',{'loop_resistance':'resistance','resistivity':'resistivity','one_way_length':'length','conductor_area':'area'},lambda x:x['loop_resistance']*x['conductor_area']-2*x['resistivity']*x['one_way_length']),
 'pump_input':('pump',{'shaft_input_power':'power','density':'density','gravity':'acceleration','flow':'flow','head':'length','efficiency':'fraction'},lambda x:x['shaft_input_power']*x['efficiency']-eq.hydraulic_power(x['density'],x['gravity'],x['flow'],x['head'])),
 'gp_sum':('gp',{'series_sum':'fraction','first_term':'fraction','common_ratio':'fraction','term_count':'count'},lambda x:x['series_sum']*(x['common_ratio']-1)-x['first_term']*(x['common_ratio']**x['term_count']-1)),
 'lossless_impedance':('lossless_line',{'characteristic_impedance':'resistance','inductance_per_length':'inductance_per_length','capacitance_per_length':'capacitance_per_length'},lambda x:x['characteristic_impedance']**2*x['capacitance_per_length']-x['inductance_per_length']),
 'bjt_gain':('bjt',{'collector_current':'current','base_current':'current','beta_gain':'fraction'},lambda x:x['collector_current']-x['base_current']*x['beta_gain']),
 'bjt_kcl':('bjt',{'emitter_current':'current','collector_current':'current','base_current':'current'},lambda x:x['emitter_current']-x['collector_current']-x['base_current']),
 'buck_ideal':('buck',{'output_voltage':'voltage','input_voltage':'voltage','duty_cycle':'fraction'},lambda x:x['output_voltage']-x['input_voltage']*x['duty_cycle']),
 'boost_ideal':('boost',{'output_voltage':'voltage','input_voltage':'voltage','duty_cycle':'fraction'},lambda x:x['output_voltage']*(1-x['duty_cycle'])-x['input_voltage']),
 'noninverting_gain':('opamp',{'voltage_gain':'fraction','feedback_resistance':'resistance','ground_resistance':'resistance'},lambda x:(x['voltage_gain']-1)*x['ground_resistance']-x['feedback_resistance']),
 'capacitor_energy':('capacitor',{'energy':'energy','capacitance':'capacitance','voltage':'voltage'},lambda x:2*x['energy']-x['capacitance']*x['voltage']**2),
 'rc_time_constant':('rc',{'time_constant':'time','resistance':'resistance','capacitance':'capacitance'},lambda x:x['time_constant']-x['resistance']*x['capacitance']),
 'bridge_average_ideal':('bridge',{'dc_voltage':'voltage','secondary_rms':'voltage'},lambda x:x['dc_voltage']-2*math.sqrt(2)*x['secondary_rms']/math.pi),
 'axial_stress':('elastic',{'stress':'stress','force':'force','area':'area'},lambda x:x['stress']*x['area']-x['force']),
 'axial_strain':('elastic',{'strain':'fraction','extension':'length','original_length':'length'},lambda x:x['strain']*x['original_length']-x['extension']),
 'hooke_axial':('elastic',{'stress':'stress','strain':'fraction','young_modulus':'stress'},lambda x:x['stress']-x['strain']*x['young_modulus']),
 'kinetic_energy':('motion',{'energy':'energy','mass':'mass','speed':'speed'},lambda x:2*x['energy']-x['mass']*x['speed']**2),
 'right_triangle':('right_triangle',{'hypotenuse':'length','leg_a':'length','leg_b':'length'},lambda x:x['hypotenuse']**2-x['leg_a']**2-x['leg_b']**2),
 'triangle_area':('triangle',{'area':'area','base':'length','height':'length'},lambda x:2*x['area']-x['base']*x['height']),
 'ap_nth':('ap',{'nth_term':'fraction','first_term':'fraction','term_count':'count','common_difference':'fraction'},lambda x:x['nth_term']-eq.arithmetic_nth(x['first_term'],x['term_count'],x['common_difference'])),
 'ap_sum':('ap',{'series_sum':'fraction','first_term':'fraction','nth_term':'fraction','term_count':'count'},lambda x:eq.arithmetic_sum_residual(x['series_sum'],x['term_count'],x['first_term'],x['nth_term'])),
}

def halfwave(g):
    peak=math.sqrt(2)*g['secondary_rms']; drop=g['forward_voltage']
    if drop>=peak: raise ValueError('no conduction; zero output outside positive model')
    theta=math.asin(drop/peak)
    return g['load_resistance']/(g['load_resistance']+g['series_resistance']+g['diode_resistance'])*(2*peak*math.cos(theta)-drop*(math.pi-2*theta))/(2*math.pi)

def rotary_voltage(g):
    n=g['phase_count']
    if n not in (3,6,12): raise ValueError('unsupported equally spaced ring count')
    return math.sin(math.pi/n)/math.sqrt(2)

def rotary_current(g):
    n=g['phase_count']; eta=g['efficiency']; pf=g['power_factor']
    if n not in (3,6,12) or not 0<eta<=1 or not 0<pf<=1: raise ValueError('invalid rotary operating condition')
    return 2*math.sqrt(2)/(n*eta*pf)

EXTRA_MODELS={
 'halfwave_nonideal_avg':({'secondary_rms':'voltage','forward_voltage':'voltage','series_resistance':'resistance','diode_resistance':'resistance','load_resistance':'resistance'},'voltage',halfwave),
 'rotary_adjacent_voltage_ratio':({'phase_count':'count'},'fraction',rotary_voltage),
 'rotary_line_current_ratio':({'phase_count':'count','efficiency':'fraction','power_factor':'fraction'},'fraction',rotary_current),
}

def extra_domain(name,value):
    if name=='duty_cycle': return 0<value<1
    if name=='term_count': return float(value).is_integer() and value>=2
    if name=='voltage_gain': return value>1
    return True
