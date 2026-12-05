const { TRAINING_DATA } = require('./trainingData');

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from',
  'has', 'he', 'in', 'is', 'it', 'its', 'of', 'on', 'that', 'the',
  'to', 'was', 'were', 'will', 'with', 'this', 'your', 'you', 'our',
  'we', 'they', 'or', 'but', 'if', 'not', 'have', 'had', 'do', 'does'
]);

/**
 * Pure-JavaScript Multinomial Naive Bayes classifier with Laplace smoothing.
 * Computes exact normalized posterior probabilities P(Spam | Email) and P(Ham | Email)
 * using log-probabilities and the log-sum-exp trick to prevent floating-point underflow.
 */
class MultinomialNaiveBayes {
  constructor(alpha = 1.0) {
    this.alpha = alpha; // Laplace smoothing parameter
    this.classDocCounts = { spam: 0, ham: 0 };
    this.classWordTotals = { spam: 0, ham: 0 };
    this.wordCounts = { spam: new Map(), ham: new Map() };
    this.vocab = new Set();
    this.totalDocs = 0;
  }

  tokenize(text) {
    if (!text || typeof text !== 'string') return [];
    return text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 2 && !STOPWORDS.has(w));
  }

  train(dataset) {
    for (const { label, text } of dataset) {
      if (label !== 'spam' && label !== 'ham') continue;
      const tokens = this.tokenize(text);
      this.classDocCounts[label] += 1;
      this.totalDocs += 1;

      const countsMap = this.wordCounts[label];
      for (const token of tokens) {
        this.vocab.add(token);
        countsMap.set(token, (countsMap.get(token) || 0) + 1);
        this.classWordTotals[label] += 1;
      }
    }
  }

  /**
   * Predicts Spam and Ham posterior probabilities and surfaces top contributing words.
   * @param {string} text
   * @param {number} spamThreshold Percentage threshold (default 50)
   */
  predict(text, spamThreshold = 50) {
    const tokens = this.tokenize(text);
    const vocabSize = Math.max(this.vocab.size, 1);

    const logPriorSpam = Math.log(
      (this.classDocCounts.spam + this.alpha) / (this.totalDocs + 2 * this.alpha)
    );
    const logPriorHam = Math.log(
      (this.classDocCounts.ham + this.alpha) / (this.totalDocs + 2 * this.alpha)
    );

    let logProbSpam = logPriorSpam;
    let logProbHam = logPriorHam;

    const denomSpam = this.classWordTotals.spam + this.alpha * vocabSize;
    const denomHam = this.classWordTotals.ham + this.alpha * vocabSize;

    const tokenContributions = [];

    for (const token of tokens) {
      const countSpam = this.wordCounts.spam.get(token) || 0;
      const countHam = this.wordCounts.ham.get(token) || 0;

      const pWordGivenSpam = (countSpam + this.alpha) / denomSpam;
      const pWordGivenHam = (countHam + this.alpha) / denomHam;

      const logSpam = Math.log(pWordGivenSpam);
      const logHam = Math.log(pWordGivenHam);

      logProbSpam += logSpam;
      logProbHam += logHam;

      if (countSpam > 0 || countHam > 0) {
        tokenContributions.push({
          word: token,
          logOdds: logSpam - logHam
        });
      }
    }

    // Log-sum-exp normalization for exact probabilities summing to 1.0
    const maxLog = Math.max(logProbSpam, logProbHam);
    const expSpam = Math.exp(logProbSpam - maxLog);
    const expHam = Math.exp(logProbHam - maxLog);
    const sumExp = expSpam + expHam;

    const spamProbability = Number(((expSpam / sumExp) * 100).toFixed(2));
    const hamProbability = Number(((expHam / sumExp) * 100).toFixed(2));

    // Deduplicate top tokens by strongest absolute log-odds influence
    const seen = new Set();
    const topIndicators = tokenContributions
      .sort((a, b) => Math.abs(b.logOdds) - Math.abs(a.logOdds))
      .filter((item) => {
        if (seen.has(item.word)) return false;
        seen.add(item.word);
        return true;
      })
      .slice(0, 5)
      .map((item) => ({
        word: item.word,
        direction: item.logOdds >= 0 ? 'spam' : 'ham'
      }));

    return {
      label: spamProbability >= spamThreshold ? 'spam' : 'ham',
      spamProbability,
      hamProbability,
      topIndicators
    };
  }
}

// Create and train singleton classifier on server startup
const classifier = new MultinomialNaiveBayes(1.0);
classifier.train(TRAINING_DATA);

module.exports = { MultinomialNaiveBayes, classifier };
