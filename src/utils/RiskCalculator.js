class RiskCalculator {
    constructor() {
      // Define risk weights for different factors
      this.riskWeights = {
        'smoking': 25,
        'poor diet': 15,
        'high sugar': 15,
        'low exercise': 20,
        'advanced age': 10,
        'young age': 5,
        'high blood pressure': 20,
        'diabetes': 25,
        'obesity': 18,
        'family history': 12,
        'stress': 10,
        'alcohol abuse': 15,
        'sedentary lifestyle': 18,
        'processed food': 12,
        'inadequate sleep': 8
      };
  
      // Risk level thresholds
      this.riskThresholds = {
        low: { min: 0, max: 30 },
        moderate: { min: 31, max: 60 },
        high: { min: 61, max: 100 }
      };
    }
  
    calculateRiskScore(factors) {
      if (!Array.isArray(factors) || factors.length === 0) {
        return 0;
      }
  
      let totalScore = 0;
      let recognizedFactors = 0;
  
      for (const factor of factors) {
        const normalizedFactor = factor.toLowerCase().trim();
        
        // Direct match
        if (this.riskWeights[normalizedFactor]) {
          totalScore += this.riskWeights[normalizedFactor];
          recognizedFactors++;
          continue;
        }
  
        // Partial matches for similar terms
        const partialMatches = this.getPartialMatches(normalizedFactor);
        if (partialMatches.length > 0) {
          // Use the highest weight from partial matches
          const maxWeight = Math.max(...partialMatches.map(match => this.riskWeights[match]));
          totalScore += maxWeight;
          recognizedFactors++;
          continue;
        }
  
        // Default score for unrecognized factors
        totalScore += 8;
        recognizedFactors++;
      }
  
      // Apply diminishing returns for multiple factors
      const diminishingFactor = this.calculateDiminishingFactor(recognizedFactors);
      totalScore *= diminishingFactor;
  
      // Cap at 100
      return Math.min(Math.round(totalScore), 100);
    }
  
    getPartialMatches(factor) {
      const matches = [];
      
      for (const [knownFactor, weight] of Object.entries(this.riskWeights)) {
        // Check if either factor contains the other as a substring
        if (factor.includes(knownFactor) || knownFactor.includes(factor)) {
          matches.push(knownFactor);
        }
        
        // Check for keyword matches
        const factorWords = factor.split(/\s+/);
        const knownWords = knownFactor.split(/\s+/);
        
        const hasCommonWords = factorWords.some(word => 
          knownWords.some(knownWord => 
            word.length > 3 && knownWord.length > 3 && 
            (word.includes(knownWord) || knownWord.includes(word))
          )
        );
        
        if (hasCommonWords && !matches.includes(knownFactor)) {
          matches.push(knownFactor);
        }
      }
      
      return matches;
    }
  
    calculateDiminishingFactor(factorCount) {
      // Diminishing returns: more factors don't scale linearly
      if (factorCount <= 1) return 1.0;
      if (factorCount <= 2) return 0.9;
      if (factorCount <= 3) return 0.8;
      if (factorCount <= 4) return 0.75;
      return 0.7; // Cap diminishing returns
    }
  
    getRiskLevel(score) {
      if (score >= this.riskThresholds.high.min) {
        return 'high';
      } else if (score >= this.riskThresholds.moderate.min) {
        return 'moderate';
      } else {
        return 'low';
      }
    }
  
    getRiskRationale(factors) {
      const rationale = [];
      
      // Sort factors by their risk weights (highest first)
      const sortedFactors = factors
        .map(factor => ({
          name: factor,
          weight: this.getFactorWeight(factor)
        }))
        .sort((a, b) => b.weight - a.weight)
        .slice(0, 3) // Top 3 factors
        .map(factor => factor.name);
  
      return sortedFactors;
    }
  
    getFactorWeight(factor) {
      const normalizedFactor = factor.toLowerCase().trim();
      
      // Direct match
      if (this.riskWeights[normalizedFactor]) {
        return this.riskWeights[normalizedFactor];
      }
  
      // Partial matches
      const partialMatches = this.getPartialMatches(normalizedFactor);
      if (partialMatches.length > 0) {
        return Math.max(...partialMatches.map(match => this.riskWeights[match]));
      }
  
      return 8; // Default weight
    }
  
    getDetailedRiskAnalysis(factors) {
      const analysis = {
        totalScore: this.calculateRiskScore(factors),
        factorBreakdown: [],
        riskLevel: '',
        recommendations: []
      };
  
      analysis.riskLevel = this.getRiskLevel(analysis.totalScore);
  
      // Detailed factor breakdown
      for (const factor of factors) {
        const weight = this.getFactorWeight(factor);
        analysis.factorBreakdown.push({
          factor,
          weight,
          impact: this.getImpactLevel(weight)
        });
      }
  
      // Sort by weight
      analysis.factorBreakdown.sort((a, b) => b.weight - a.weight);
  
      return analysis;
    }
  
    getImpactLevel(weight) {
      if (weight >= 20) return 'high';
      if (weight >= 12) return 'moderate';
      return 'low';
    }
  
    // Validate risk score calculation
    validateRiskCalculation(factors, expectedRange = null) {
      const score = this.calculateRiskScore(factors);
      const validation = {
        isValid: true,
        score,
        issues: []
      };
  
      if (score < 0 || score > 100) {
        validation.isValid = false;
        validation.issues.push('Score out of valid range (0-100)');
      }
  
      if (factors.length === 0 && score !== 0) {
        validation.isValid = false;
        validation.issues.push('Non-zero score with no factors');
      }
  
      if (expectedRange && (score < expectedRange.min || score > expectedRange.max)) {
        validation.isValid = false;
        validation.issues.push(`Score outside expected range ${expectedRange.min}-${expectedRange.max}`);
      }
  
      return validation;
    }
  
    // Get risk score statistics for a set of factor combinations
    getRiskStatistics(factorSets) {
      const scores = factorSets.map(factors => this.calculateRiskScore(factors));
      
      return {
        min: Math.min(...scores),
        max: Math.max(...scores),
        average: Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length),
        distribution: {
          low: scores.filter(score => this.getRiskLevel(score) === 'low').length,
          moderate: scores.filter(score => this.getRiskLevel(score) === 'moderate').length,
          high: scores.filter(score => this.getRiskLevel(score) === 'high').length
        }
      };
    }
  }
  
export default RiskCalculator;