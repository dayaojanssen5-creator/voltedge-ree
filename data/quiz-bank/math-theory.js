'use strict';
(function(){const b=globalThis.veBuildQuizBank("MATH");const data=[
  [
    "Algebra and Complex Numbers",
    "What restriction is necessary before dividing both sides of an equation by a variable expression?",
    "The divisor must be nonzero for the cases being considered.",
    [
      "The divisor must be positive.",
      "The original equation must be quadratic.",
      "The variable must be an integer."
    ],
    "Division by zero is undefined; check the excluded case separately."
  ],
  [
    "Algebra and Complex Numbers",
    "Which operation preserves all solutions of an equation without introducing an extraneous root?",
    "Adding the same defined expression to both sides.",
    [
      "Squaring both sides without checking solutions.",
      "Multiplying both sides by a possibly zero expression.",
      "Taking reciprocals without excluding zero."
    ],
    "Addition is reversible where expressions are defined; other operations can change the solution set."
  ],
  [
    "Algebra and Complex Numbers",
    "What does a negative discriminant imply for a quadratic equation with real coefficients and nonzero leading coefficient?",
    "It has no real roots.",
    [
      "It has one repeated real root.",
      "It has two distinct positive real roots.",
      "It has infinitely many real roots."
    ],
    "The square root of the discriminant is not real when the discriminant is negative."
  ],
  [
    "Algebra and Complex Numbers",
    "What is the product of a complex number and its conjugate?",
    "Its magnitude squared.",
    [
      "Its imaginary part only.",
      "Its magnitude with a negative sign.",
      "Its argument in radians."
    ],
    "For z=a+jb, zz*=a²+b²=|z|²."
  ],
  [
    "Algebra and Complex Numbers",
    "When is a geometric series with nonzero first term convergent to a finite sum as the number of terms tends to infinity?",
    "When the magnitude of its common ratio is less than one.",
    [
      "When the common ratio is greater than one.",
      "Whenever the common ratio is negative.",
      "Whenever the common ratio is nonzero."
    ],
    "The geometric tail approaches zero exactly when |r|<1."
  ],
  [
    "Algebra and Complex Numbers",
    "For a square coefficient matrix with nonzero determinant, what can be concluded about Ax=b?",
    "There is one solution for every compatible b.",
    [
      "There are always infinitely many solutions.",
      "There is never a solution.",
      "Only b=0 has a solution."
    ],
    "A nonzero determinant implies invertibility."
  ],
  [
    "Algebra and Complex Numbers",
    "What does an eigenvector satisfy for a matrix A?",
    "Av is a scalar multiple of the same nonzero vector v.",
    [
      "Av is necessarily perpendicular to v.",
      "Av must be the zero vector for every eigenvector.",
      "v must be a column of A."
    ],
    "The defining relation is Av=λv with v≠0."
  ],
  [
    "Trigonometry",
    "Why does the law of cosines reduce to the Pythagorean theorem when the included angle is 90°?",
    "The cosine of 90° is zero.",
    [
      "The sine of 90° is zero.",
      "The two legs become equal.",
      "The third side equals the sum of the legs."
    ],
    "The term −2ab cosθ vanishes at θ=90°."
  ],
  [
    "Trigonometry",
    "In which unit should the independent variable be expressed for d(sin x)/dx=cos x without a conversion factor?",
    "Radians",
    [
      "Degrees",
      "Revolutions",
      "Percent"
    ],
    "The standard derivative identity assumes radian measure."
  ],
  [
    "Trigonometry",
    "What does the phase angle describe in two sinusoids of the same frequency?",
    "Their relative angular displacement.",
    [
      "Their sum of RMS magnitudes only.",
      "The frequency difference only.",
      "The time-average of their product regardless of phase."
    ],
    "Phase offset expresses relative position in their cycles."
  ],
  [
    "Trigonometry",
    "Which trigonometric identity is valid for every real angle x?",
    "sin²x+cos²x=1",
    [
      "sin x+cos x=1",
      "tan²x+cos²x=1",
      "sin²x−cos²x=1"
    ],
    "The unit-circle relation gives sin²x+cos²x=1."
  ],
  [
    "Trigonometry",
    "Why can the side-side-angle case of the sine law produce two possible triangles?",
    "Supplementary angles have equal sine.",
    [
      "Cosine is constant for every angle.",
      "All triangles have two right angles.",
      "The law of sines requires three equal sides."
    ],
    "For angles between 0° and 180°, θ and 180°−θ have the same sine; geometric conditions determine valid cases."
  ],
  [
    "Analytic Geometry",
    "What is the slope relationship between two nonvertical perpendicular lines when both slopes are finite and nonzero?",
    "Their slopes multiply to −1.",
    [
      "Their slopes are equal.",
      "Their slopes add to zero in every case.",
      "Their slopes multiply to 1."
    ],
    "Perpendicular direction vectors have zero dot product."
  ],
  [
    "Analytic Geometry",
    "What is the locus of points in a plane at a fixed positive distance from one fixed point?",
    "Circle",
    [
      "Parabola",
      "Hyperbola",
      "Straight line"
    ],
    "The fixed point is the center and the fixed distance is the radius."
  ],
  [
    "Analytic Geometry",
    "Which property defines an ellipse using two fixed foci?",
    "The sum of distances to its foci is constant.",
    [
      "The difference of distances to its foci is constant.",
      "Its distance from one focus is always zero.",
      "Its distance to every straight line is constant."
    ],
    "An ellipse has constant total focal distance, with the constant greater than the focal separation."
  ],
  [
    "Analytic Geometry",
    "In standard Cartesian coordinates, what is the geometric meaning of the dot product of two nonzero perpendicular vectors?",
    "It equals zero.",
    [
      "It equals the product of magnitudes.",
      "It equals the sum of magnitudes.",
      "It is always negative."
    ],
    "A·B=|A||B|cosθ; cos90°=0."
  ],
  [
    "Analytic Geometry",
    "What does the cross-product magnitude of two vectors in three-dimensional space represent?",
    "Area of the parallelogram they span.",
    [
      "Length of their vector sum.",
      "Volume of a sphere.",
      "Dot product of the same vectors."
    ],
    "|A×B|=|A||B|sinθ, which is the parallelogram area."
  ],
  [
    "Probability and Statistics",
    "When are two events with positive probabilities mutually exclusive?",
    "They cannot occur together.",
    [
      "They must be independent.",
      "They must have equal probabilities.",
      "Their union must have probability one."
    ],
    "Mutual exclusivity means P(A∩B)=0."
  ],
  [
    "Probability and Statistics",
    "Why are mutually exclusive events with positive probabilities not independent?",
    "Their joint probability is zero but the product of their probabilities is positive.",
    [
      "Their individual probabilities are always zero.",
      "Their union has probability greater than one.",
      "Their conditional probabilities are always one."
    ],
    "Independence requires P(A∩B)=P(A)P(B), which fails in this case."
  ],
  [
    "Probability and Statistics",
    "What distinguishes sampling without replacement from repeated independent drawing in a finite population?",
    "The probability of later draws can depend on earlier draws.",
    [
      "Every draw has exactly the same conditional distribution regardless of previous draws.",
      "No sample can contain more than one object.",
      "The population becomes infinite."
    ],
    "Removing an item changes the remaining population."
  ],
  [
    "Probability and Statistics",
    "What conditions characterize an ordinary binomial model?",
    "Fixed number of independent Bernoulli trials with constant success probability.",
    [
      "A continuously changing success probability and unbounded trial count.",
      "Only one trial and three possible outcomes.",
      "A normally distributed measurement with no trials."
    ],
    "The binomial model counts successes in n independent identical Bernoulli trials."
  ],
  [
    "Probability and Statistics",
    "What does a cumulative distribution function F(x) represent?",
    "P(X≤x)",
    [
      "P(X>x)",
      "The expected value of X",
      "The variance of X"
    ],
    "The CDF accumulates probability up to and including x."
  ],
  [
    "Probability and Statistics",
    "Which relationship is always true for the complement Aᶜ of an event A?",
    "P(Aᶜ)=1−P(A).",
    [
      "P(Aᶜ)=P(A) for all events.",
      "P(Aᶜ)=1/P(A).",
      "P(Aᶜ)=0 for all events."
    ],
    "An event and its complement partition the sample space."
  ],
  [
    "Calculus 1 — Differential",
    "What condition is sufficient for differentiability at a point to imply continuity at that point?",
    "Differentiability itself is sufficient.",
    [
      "The derivative must equal zero.",
      "The function must be polynomial.",
      "The function must be periodic."
    ],
    "Every real function differentiable at a point is continuous there."
  ],
  [
    "Calculus 1 — Differential",
    "What does a positive first derivative throughout an interval imply for a differentiable real function?",
    "It is strictly increasing on that interval.",
    [
      "It is constant throughout the interval.",
      "It is always concave down.",
      "Its value is necessarily positive."
    ],
    "The mean value theorem gives positive differences as x increases."
  ],
  [
    "Calculus 1 — Differential",
    "At an interior stationary point, what does a positive second derivative imply when the second derivative test applies?",
    "A strict local minimum.",
    [
      "A strict local maximum.",
      "An inflection point in every case.",
      "The function is discontinuous."
    ],
    "f′=0 and f″>0 imply locally upward curvature and a minimum."
  ],
  [
    "Calculus 1 — Differential",
    "Which derivative rule applies directly to a composition f(g(x))?",
    "Chain rule",
    [
      "Quotient rule alone",
      "Power rule applied only to f",
      "Fundamental theorem of calculus alone"
    ],
    "The derivative is f′(g(x))g′(x)."
  ],
  [
    "Calculus 1 — Differential",
    "Why is f′(x)=0 alone not sufficient to establish a local extremum?",
    "A stationary inflection point can also have zero derivative.",
    [
      "Every stationary point is discontinuous.",
      "A zero derivative is impossible for a real function.",
      "The second derivative is always positive at stationary points."
    ],
    "For example, x³ has f′(0)=0 but no local extremum there."
  ],
  [
    "Calculus 1 — Differential",
    "What does a negative second derivative throughout an interval imply about a twice-differentiable function?",
    "Its graph is concave down on that interval.",
    [
      "Its function values are all negative.",
      "Its first derivative is always zero.",
      "Its graph must cross the x-axis."
    ],
    "A negative second derivative means decreasing slopes and concavity down."
  ],
  [
    "Calculus 2 — Integral",
    "What is the role of an arbitrary constant C in an indefinite integral?",
    "It represents the family of antiderivatives.",
    [
      "It changes the derivative of the antiderivative by C.",
      "It is always zero.",
      "It is the upper limit of integration."
    ],
    "Adding a constant does not change a derivative."
  ],
  [
    "Calculus 2 — Integral",
    "When a definite integral has negative contributions below the x-axis, what does it represent?",
    "Net signed area under the function.",
    [
      "Total geometric area regardless of sign.",
      "The average of the two endpoint values always.",
      "The maximum height of the graph."
    ],
    "The signed integral subtracts regions where f(x)<0."
  ],
  [
    "Calculus 2 — Integral",
    "Which substitution principle is the inverse counterpart of the differentiation chain rule?",
    "Change of variable in integration",
    [
      "Integration by parts only",
      "The determinant rule",
      "Partial fraction decomposition only"
    ],
    "When u=g(x), du=g′(x)dx gives the substitution rule."
  ],
  [
    "Calculus 2 — Integral",
    "What does the disk method integrate to find volume of revolution about an axis?",
    "Cross-sectional disk area along the axis.",
    [
      "The circumference alone along the axis.",
      "Only the radius at the endpoint.",
      "The derivative of the cross-sectional area alone."
    ],
    "Volume is the integral of cross-sectional area, πr² for disks."
  ],
  [
    "Calculus 2 — Integral",
    "When is an improper integral over an infinite interval called convergent?",
    "When its defining limit exists as a finite value.",
    [
      "Whenever the integrand is positive.",
      "Whenever the upper bound is written as infinity.",
      "Whenever the integrand approaches zero, regardless of rate."
    ],
    "The limit of truncated definite integrals determines convergence."
  ],
  [
    "Engineering Data Analysis",
    "Which statistic is especially sensitive to a single extreme numerical observation?",
    "Arithmetic mean",
    [
      "Median",
      "Rank order of the middle value only",
      "Interquartile range in every possible data set"
    ],
    "A large extreme value directly changes the sum used in the mean."
  ],
  [
    "Engineering Data Analysis",
    "Why is sample variance usually computed with denominator n−1 when estimating population variance from an independent random sample?",
    "One degree of freedom is used to estimate the sample mean.",
    [
      "It makes all sample deviations equal.",
      "It converts variance into standard deviation.",
      "It guarantees every estimate equals the population value."
    ],
    "Under usual assumptions, the n−1 correction makes the variance estimator unbiased."
  ],
  [
    "Engineering Data Analysis",
    "What is the meaning of a positive regression residual y−ŷ?",
    "The observed response exceeds its fitted value.",
    [
      "The fitted response exceeds its observed value.",
      "The observation equals its fitted value.",
      "The fitted slope must be positive."
    ],
    "The residual sign compares observed and predicted response."
  ],
  [
    "Engineering Data Analysis",
    "In an ordinary hypothesis test, what does a p-value describe under the null model?",
    "Probability of a test statistic at least as extreme in the specified direction as observed.",
    [
      "Probability that the null hypothesis is true.",
      "Probability that the alternative is false.",
      "The magnitude of measurement error."
    ],
    "A p-value is calculated conditional on the null model, not a posterior probability of a hypothesis."
  ],
  [
    "Engineering Data Analysis",
    "What does correlation alone fail to establish between two measured variables?",
    "A causal relationship.",
    [
      "A measure of linear association.",
      "Whether their sample correlation is positive or negative.",
      "Whether their observed values are paired."
    ],
    "Confounding and other mechanisms can produce association without causation."
  ],
  [
    "Engineering Data Analysis",
    "What is the purpose of random sampling from a defined population?",
    "Reduce selection bias and support statistical inference under the sampling design.",
    [
      "Guarantee no outliers will occur.",
      "Force the sample mean to equal the population mean exactly.",
      "Ensure every measured quantity is normally distributed."
    ],
    "Probability sampling supports inference about the population and sampling uncertainty."
  ],
  [
    "Differential Equations",
    "What is the order of a differential equation?",
    "The order of its highest derivative.",
    [
      "The number of terms in the equation.",
      "The degree of its lowest derivative.",
      "The number of solutions it has."
    ],
    "For example, an equation containing y″ but no higher derivative is second order."
  ],
  [
    "Differential Equations",
    "What is an equilibrium solution of an autonomous equation y′=f(y)?",
    "A constant y* satisfying f(y*)=0.",
    [
      "Any solution with a nonzero slope.",
      "A solution that must diverge to infinity.",
      "The derivative of the forcing function."
    ],
    "At an equilibrium, the derivative vanishes and the constant state satisfies the ODE."
  ],
  [
    "Differential Equations",
    "What distinguishes the homogeneous part of a linear differential equation from its forced form?",
    "The homogeneous equation has zero forcing.",
    [
      "The homogeneous equation has no derivatives.",
      "The homogeneous equation has no coefficients.",
      "The homogeneous equation is always first order."
    ],
    "Setting the forcing term to zero yields the associated homogeneous equation."
  ],
  [
    "Differential Equations",
    "Why is an integrating factor used for a first-order linear equation y′+P(x)y=Q(x)?",
    "It converts the left side into a product derivative.",
    [
      "It eliminates the independent variable completely.",
      "It makes every equation separable without conditions.",
      "It always makes the solution constant."
    ],
    "Multiplying by e^(∫P dx) yields the derivative of the integrating factor times y."
  ],
  [
    "Differential Equations",
    "For a continuous-time linear system, what does a natural mode e^(−at) with a>0 do as t increases?",
    "Decay exponentially.",
    [
      "Grow without bound.",
      "Oscillate with constant amplitude.",
      "Remain constant at its initial value."
    ],
    "A negative real exponent produces exponential decay."
  ],
  [
    "Numerical Methods and Analysis",
    "Which property makes the bisection method reliable for locating a root in a continuous function on a bracket?",
    "Opposite signs at the bracket endpoints.",
    [
      "The derivative is always positive.",
      "The equation is necessarily a polynomial.",
      "The endpoints have equal nonzero values."
    ],
    "Continuity and a sign change imply a root; bisection preserves a sign-changing bracket."
  ],
  [
    "Numerical Methods and Analysis",
    "What can make a Newton-Raphson update undefined at an iterate?",
    "A zero derivative in its denominator.",
    [
      "A nonzero derivative.",
      "The function being differentiable.",
      "An initial value equal to a simple root."
    ],
    "The update x₁=x₀−f(x₀)/f′(x₀) requires a nonzero denominator."
  ],
  [
    "Numerical Methods and Analysis",
    "What is the distinction between interpolation and extrapolation?",
    "Interpolation estimates within the sampled range; extrapolation estimates outside it.",
    [
      "Interpolation always uses derivatives; extrapolation never does.",
      "Interpolation is only linear; extrapolation only quadratic.",
      "They are identical for every data set."
    ],
    "Their distinction is the position of the target relative to the data range."
  ],
  [
    "Numerical Methods and Analysis",
    "Why can reducing a numerical integration step improve approximation accuracy for a sufficiently smooth function?",
    "The local approximation usually better follows the function over smaller intervals.",
    [
      "The actual mathematical integral changes with step size.",
      "Rounding error is guaranteed to disappear.",
      "Every quadrature method becomes exactly correct for all functions."
    ],
    "Smaller steps generally reduce discretization error, although finite precision can matter."
  ],
  [
    "Numerical Methods and Analysis",
    "What does a numerical solver's residual measure?",
    "How closely the computed solution satisfies the governing equation.",
    [
      "The exact error relative to the unknown true solution in every case.",
      "Only the number of iterations.",
      "The processor's available memory."
    ],
    "A residual measures equation mismatch; its relationship to solution error depends on conditioning."
  ]
];for(const [i,[topic,question,answer,distractors,solution]] of data.entries())b.theory(topic,String(i+1),0,question,answer,distractors,solution);globalThis.vePilotQuizBanks["MATH"].push(...b.rows);})();
