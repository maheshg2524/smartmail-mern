const { classifier } = require('./naiveBayes');

const samples = [
  'URGENT: Congratulations you won a free lottery prize claim cash now!',
  'Hi team, please review the quarterly report before our Friday meeting.'
];

for (const sample of samples) {
  const result = classifier.predict(sample);
  console.log({ sample, ...result });
}
