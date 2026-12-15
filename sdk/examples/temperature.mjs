export const temperature = {
  name: 'convert_temperature',
  description: '把摄氏温度转成华氏温度，或把华氏温度转成摄氏温度。结果保留两位小数。',
  input: {
    value: { type: 'number', description: '输入温度的数值' },
    from: { type: 'string', enum: ['C', 'F'], description: '输入单位，C 为摄氏，F 为华氏' },
  },
  run({ value, from }) {
    const result = from === 'C' ? (value * 9) / 5 + 32 : ((value - 32) * 5) / 9
    if (!Number.isFinite(result)) throw new RangeError('Temperature out of range')
    return { value: Number(result.toFixed(2)), unit: from === 'C' ? 'F' : 'C' }
  },
}
