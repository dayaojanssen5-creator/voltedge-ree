"""Shared trusted arithmetic for V3 and the offline symbolic comparator.

Functions accept numbers or SymPy expressions. No source-text parsing,
user-provided expressions, unit conversion or model selection occurs here.
"""
import math

def ohm_voltage(current, resistance):
    return current * resistance

def ohm_current(voltage, resistance):
    return voltage / resistance

def dc_power(voltage, current):
    return voltage * current

def power_from_voltage(voltage, resistance):
    return voltage**2 / resistance

def power_from_current(current, resistance):
    return current**2 * resistance

def transformer_voltage_residual(primary_voltage, secondary_voltage, primary_turns, secondary_turns):
    return primary_voltage * secondary_turns - secondary_voltage * primary_turns

def motor_rotor_speed(synchronous_rpm, slip):
    return synchronous_rpm * (1 - slip)

def rotor_copper_power(airgap_power, slip):
    return airgap_power * slip

def rotor_developed_power(airgap_power, slip):
    return airgap_power * (1 - slip)

def balanced_apparent_power(line_voltage, line_current, root_three=math.sqrt(3)):
    return root_three * line_voltage * line_current

def real_power(apparent_power, power_factor):
    return apparent_power * power_factor

def power_triangle_residual(apparent_power, real, reactive):
    return apparent_power**2 - real**2 - reactive**2

def hydraulic_power(density, gravity, flow, head):
    return density * gravity * flow * head

def arithmetic_nth(first_term, term_count, common_difference):
    return first_term + (term_count - 1) * common_difference

def arithmetic_sum_residual(series_sum, term_count, first_term, nth_term):
    return 2 * series_sum - term_count * (first_term + nth_term)
